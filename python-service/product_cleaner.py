"""Cleans product values and flags anything that is not safe to fix automatically."""

import re
from decimal import ROUND_HALF_UP, Decimal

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
