from column_matcher import suggest_mapping


def test_suggests_common_supplier_headers():
    headers = ["Prod Code", "Item Description", "RRP", "Qty Available", "Barcode"]
    assert suggest_mapping(headers) == {
        "sku": "Prod Code",
        "name": "Item Description",
        "price": "RRP",
        "stock": "Qty Available",
    }


def test_leaves_unknown_headers_unmatched():
    assert set(suggest_mapping(["Colour", "Weight kg"]).values()) == {None}
