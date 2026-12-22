"""Turns an uploaded supplier file into clean headers and rows."""

import csv
import io

POSSIBLE_DELIMITERS = [",", ";", "\t", "|"]
ROWS_TO_INSPECT = 20
MAX_ROWS = 5000


class UnreadableFileError(ValueError):
    """Raised with a message that is safe to show to the user."""


def decode_file(file_bytes: bytes) -> str:
    # Excel's "Unicode text" export is UTF-16 and always starts with one of these marks
    if file_bytes.startswith((b"\xff\xfe", b"\xfe\xff")):
        return file_bytes.decode("utf-16", errors="replace")

    # Spreadsheets contain binary null bytes, which no normal CSV has
    if b"\x00" in file_bytes:
        raise UnreadableFileError(
            "That looks like a spreadsheet, not a CSV. Save it as CSV and try again."
        )

    try:
        return file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        # Older versions of Excel on Windows save CSVs in this encoding
        return file_bytes.decode("cp1252", errors="replace")


def parse_rows(file_text: str, delimiter: str) -> list[list[str]]:
    # newline="" keeps line breaks inside quoted cells intact
    return list(csv.reader(io.StringIO(file_text, newline=""), delimiter=delimiter))


def detect_delimiter(file_text: str) -> str:
    """Pick the delimiter that splits the most rows into two or more columns."""
    sample_text = "\n".join(file_text.splitlines()[:ROWS_TO_INSPECT])

    def count_cells(delimiter: str) -> int:
        return sum(len(row) - 1 for row in parse_rows(sample_text, delimiter) if row)

    return max(POSSIBLE_DELIMITERS, key=count_cells)


def find_header_index(rows: list[list[str]]) -> int:
    """Skip title lines, such as 'Price list 2026', that sit above the real headers."""
    filled_counts = [sum(bool(cell.strip()) for cell in row) for row in rows[:ROWS_TO_INSPECT]]
    widest_row = max(filled_counts, default=0)

    for row_index, filled_count in enumerate(filled_counts):
        if filled_count >= 2 and filled_count >= widest_row * 0.7:
            return row_index

    raise UnreadableFileError(
        "No columns found. The file needs a header row and at least two columns."
    )


def make_headers_unique(raw_headers: list[str]) -> list[str]:
    """Columns are matched by name, so blank and repeated headers need their own name."""
    unique_headers = []

    for column_number, raw_header in enumerate(raw_headers, start=1):
        base_header = " ".join(raw_header.split()) or f"Column {column_number}"
        header = base_header
        copy_number = 2

        while header in unique_headers:
            header = f"{base_header} ({copy_number})"
            copy_number += 1

        unique_headers.append(header)

    return unique_headers


def read_supplier_file(file_bytes: bytes) -> dict:
    file_text = decode_file(file_bytes)

    if not file_text.strip():
        raise UnreadableFileError("That file is empty.")

    try:
        all_rows = parse_rows(file_text, detect_delimiter(file_text))
    except csv.Error as error:
        raise UnreadableFileError("That file could not be read as a CSV.") from error

    header_index = find_header_index(all_rows)
    data_rows = all_rows[header_index + 1 :]

    if not data_rows:
        raise UnreadableFileError("The file has headers but no rows underneath.")

    if len(data_rows) > MAX_ROWS:
        raise UnreadableFileError(
            f"The file has more than {MAX_ROWS:,} rows. Split it up and try again."
        )

    # Some rows can be longer or shorter than the header, so pad everything to the same width
    column_count = max(len(row) for row in [all_rows[header_index], *data_rows])
    padded_headers = all_rows[header_index] + [""] * (column_count - len(all_rows[header_index]))

    return {
        "headers": make_headers_unique(padded_headers),
        "rows": [row + [""] * (column_count - len(row)) for row in data_rows],
        # Lets the review screen show the same row number the user sees in Excel
        "first_row_number": header_index + 2,
    }
