"""HTTP layer for the cleaning service. The Node server is its only intended caller."""

from typing import Literal

from fastapi import FastAPI, HTTPException, UploadFile
from pydantic import BaseModel, model_validator

from column_matcher import suggest_mapping
from csv_reader import UnreadableFileError, read_supplier_file
from product_cleaner import clean_supplier_rows, recheck_products

ProductField = Literal["sku", "name", "price", "stock"]
REQUIRED_FIELDS = ["sku", "name", "price"]

app = FastAPI(title="Import Mapper cleaning service")


class CleanRequest(BaseModel):
    headers: list[str]
    rows: list[list[str]]
    mapping: dict[ProductField, str | None]
    first_row_number: int

    @model_validator(mode="after")
    def check_mapping(self) -> "CleanRequest":
        chosen_headers = [header for header in self.mapping.values() if header]

        if any(not self.mapping.get(field) for field in REQUIRED_FIELDS):
            raise ValueError("SKU, name and price must all be matched")
        if len(set(chosen_headers)) != len(chosen_headers):
            raise ValueError("Each column can only be matched once")
        if not set(chosen_headers) <= set(self.headers):
            raise ValueError("A matched column is not in the file")
        if any(len(row) != len(self.headers) for row in self.rows):
            raise ValueError("Every row must have one value per column")

        return self


class RecheckRequest(BaseModel):
    fields: list[ProductField]
    products: list[dict[ProductField, str]]

    @model_validator(mode="after")
    def check_fields(self) -> "RecheckRequest":
        if any(field not in self.fields for field in REQUIRED_FIELDS):
            raise ValueError("SKU, name and price are required")

        return self


@app.post("/analyse")
def analyse_file(file: UploadFile) -> dict:
    try:
        supplier_file = read_supplier_file(file.file.read())
    except UnreadableFileError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    return {**supplier_file, "suggested_mapping": suggest_mapping(supplier_file["headers"])}


@app.post("/clean")
def clean_products(request: CleanRequest) -> dict:
    return clean_supplier_rows(
        request.headers, request.rows, request.mapping, request.first_row_number
    )


@app.post("/recheck")
def recheck(request: RecheckRequest) -> dict:
    return {"products": recheck_products(request.fields, request.products)}
