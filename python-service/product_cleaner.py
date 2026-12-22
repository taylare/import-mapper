"""Cleans product values and flags anything that is not safe to fix automatically."""

import re
from decimal import ROUND_HALF_UP, Decimal

import pandas as pd

PRODUCT_FIELDS = ["sku", "name", "price", "stock"]

# Accepts 1299, 1299.50 and 1,299.50 but not 1.299,50, which could mean two different prices
NUMBER_PATTERN = re.compile(r"^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$")


def tidy_text(value: str) -> str:
    return " ".join(value.split())


def clean_price(value: str) -> str:
    price_text = tidy_text(value)
    number_text = re.sub(r"^(AUD|A\$|\$)\s*\$?\s*|\s*AUD$", "", price_text, flags=re.IGNORECASE)

    if not NUMBER_PATTERN.match(number_text):
        return price_text

    # Decimal avoids the rounding surprises floats have with money
    price = Decimal(number_text.replace(",", ""))
    return str(price.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def clean_stock(value: str) -> str:
    stock_text = tidy_text(value)
    number_text = re.sub(r"\s*(units?|pcs|ea)$", "", stock_text, flags=re.IGNORECASE)

    # Part quantities such as 2.5 are left alone so they get flagged, not rounded
    if NUMBER_PATTERN.match(number_text) and Decimal(number_text.replace(",", "")) % 1 == 0:
        return str(int(Decimal(number_text.replace(",", ""))))

    return stock_text


FIELD_CLEANERS = {
    "sku": tidy_text,
    "name": tidy_text,
    "price": clean_price,
    "stock": clean_stock,
}


def clean_values(products: pd.DataFrame) -> pd.DataFrame:
    cleaned_products = products.copy()

    for field in products.columns:
        cleaned_products[field] = [FIELD_CLEANERS[field](value) for value in products[field]]

    return cleaned_products


def find_issues(products: pd.DataFrame) -> list[dict[str, str]]:
    """Return one {field: message} dictionary per product, empty when the row is fine."""
    # Suppliers mix cases, but AB-1 and ab-1 would clash in most systems
    comparable_skus = products["sku"].str.lower()
    is_repeated_sku = comparable_skus.duplicated(keep=False) & (comparable_skus != "")
    all_issues = []

    for product, sku_is_repeated in zip(products.to_dict("records"), is_repeated_sku, strict=True):
        row_issues = {
            field: f"{'SKU' if field == 'sku' else field.capitalize()} is missing"
            for field, value in product.items()
            if value == ""
        }

        if sku_is_repeated:
            row_issues["sku"] = "SKU is used more than once"

        if product.get("price") and not re.fullmatch(r"\d+\.\d{2}", product["price"]):
            row_issues["price"] = "Price is not a valid amount"
        elif product.get("price") == "0.00":
            row_issues["price"] = "Price is zero"

        if product.get("stock") and not re.fullmatch(r"\d+", product["stock"]):
            row_issues["stock"] = "Stock must be a whole number"

        all_issues.append(row_issues)

    return all_issues


def clean_supplier_rows(
    headers: list[str], rows: list[list[str]], mapping: dict[str, str | None], first_row_number: int
) -> dict:
    supplier_data = pd.DataFrame(rows, columns=headers, dtype=str)
    active_fields = [field for field in PRODUCT_FIELDS if mapping.get(field)]

    original_products = supplier_data[[mapping[field] for field in active_fields]].copy()
    original_products.columns = active_fields
    cleaned_products = clean_values(original_products)

    is_empty = (cleaned_products == "").all(axis=1)
    # Checked after cleaning, so rows that only differ by spacing or a $ sign still count
    is_duplicate = cleaned_products.duplicated() & ~is_empty
    kept_products = cleaned_products[~is_empty & ~is_duplicate]

    return {
        "fields": active_fields,
        "removed": {"empty": int(is_empty.sum()), "duplicates": int(is_duplicate.sum())},
        "products": [
            {
                "row_number": first_row_number + row_index,
                "values": values,
                "original": original_products.loc[row_index].to_dict(),
                "issues": issues,
            }
            for row_index, values, issues in zip(
                kept_products.index,
                kept_products.to_dict("records"),
                find_issues(kept_products),
                strict=True,
            )
        ],
    }


def recheck_products(fields: list[str], product_values: list[dict[str, str]]) -> list[dict]:
    """Clean and check rows again after the user edits them, without removing any."""
    if not product_values:
        return []

    products = clean_values(pd.DataFrame(product_values, columns=fields, dtype=str).fillna(""))

    return [
        {"values": values, "issues": issues}
        for values, issues in zip(products.to_dict("records"), find_issues(products), strict=True)
    ]
