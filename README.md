# Import Mapper

Turns messy supplier CSVs into clean product files. Upload a file, match its columns to your product fields, fix anything flagged, and download the result.

## How it fits together

```
Browser  ->  Node + Express (web/)  ->  Python + FastAPI (python-service/)
             pages, uploads,            reads the CSV, suggests matches,
             templates, export          cleans and checks the products
```
