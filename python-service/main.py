"""HTTP layer for the cleaning service. The Node server is its only intended caller."""

from fastapi import FastAPI, HTTPException, UploadFile

from column_matcher import suggest_mapping
from csv_reader import UnreadableFileError, read_supplier_file

app = FastAPI(title="Import Mapper cleaning service")


@app.post("/analyse")
def analyse_file(file: UploadFile) -> dict:
    try:
        supplier_file = read_supplier_file(file.file.read())
    except UnreadableFileError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    return {**supplier_file, "suggested_mapping": suggest_mapping(supplier_file["headers"])}
