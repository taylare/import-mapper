import pytest

from csv_reader import UnreadableFileError, read_supplier_file


def test_reads_semicolons_old_encoding_and_repeated_headers():
    supplier_file = read_supplier_file("Code;Name;Name;\nA1;Café;x;y\n".encode("cp1252"))
    assert supplier_file["headers"] == ["Code", "Name", "Name (2)", "Column 4"]
    assert supplier_file["rows"] == [["A1", "Café", "x", "y"]]


@pytest.mark.parametrize("bad_file", [b"", b"just one line", b"sku,name\n", b"PK\x03\x04\x00\x00"])
def test_rejects_unusable_files(bad_file):
    with pytest.raises(UnreadableFileError):
        read_supplier_file(bad_file)
