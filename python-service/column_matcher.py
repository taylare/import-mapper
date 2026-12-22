"""Suggests which supplier column belongs to each product field."""

import re
from difflib import SequenceMatcher

# Add the names your own suppliers use here to improve the suggestions
FIELD_SYNONYMS = {
    "sku": [
        "sku",
        "product code",
        "prod code",
        "item code",
        "item no",
        "item number",
        "part number",
        "part no",
        "stock code",
        "code",
    ],
    "name": [
        "name",
        "product name",
        "item name",
        "description",
        "product description",
        "item description",
        "title",
        "product",
    ],
    "price": [
        "price",
        "unit price",
        "sell price",
        "retail price",
        "rrp",
        "price inc gst",
        "price ex gst",
        "list price",
    ],
    "stock": [
        "stock",
        "stock on hand",
        "soh",
        "qty",
        "quantity",
        "qty available",
        "available",
        "stock level",
        "on hand",
        "inventory",
    ],
}

# Below this score a guess is wrong too often to be worth showing
MINIMUM_SCORE = 0.75


def simplify_header(header: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", header.lower()).strip()


def score_match(header: str, field: str) -> float:
    simple_header = simplify_header(header)
    return max(
        SequenceMatcher(None, simple_header, synonym).ratio() for synonym in FIELD_SYNONYMS[field]
    )


def suggest_mapping(headers: list[str]) -> dict[str, str | None]:
    scored_pairs = [
        (score_match(header, field), field, header)
        for field in FIELD_SYNONYMS
        for header in headers
    ]
    # Strongest matches choose first, so a weak guess cannot take another field's column
    scored_pairs.sort(key=lambda pair: pair[0], reverse=True)

    mapping: dict[str, str | None] = dict.fromkeys(FIELD_SYNONYMS)
    used_headers = set()

    for score, field, header in scored_pairs:
        if score >= MINIMUM_SCORE and mapping[field] is None and header not in used_headers:
            mapping[field] = header
            used_headers.add(header)

    return mapping
