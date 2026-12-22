# Import Mapper

Turns messy supplier CSVs into clean product files. Upload a file, match its columns to your product fields, fix anything flagged, and download the result.

![The Match screen, with lines joining supplier columns to product fields](docs/match.png)

## How it fits together

```
Browser  ->  Node + Express (web/)  ->  Python + FastAPI (python-service/)
             pages, uploads,            reads the CSV, suggests matches,
             templates, export          cleans and checks the products
```

## Run it

You need Node 20.11 or newer and Python 3.11 or newer. Use two terminals.

**Python service**

```bash
cd python-service
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

**Node app**

```bash
cd web
npm install
npm start
```

Open http://localhost:3000.
Choose "Try it with a messy sample file" to see it working straight away.

## Tests and checks

```bash
cd python-service
pip install -r requirements-dev.txt
ruff check . && ruff format --check . && python -m pytest

cd ../web
npm run lint && npm test
```

GitHub Actions runs the same checks on every push.

![The Review screen, with problem cells flagged](docs/review.png)

## What it does with each problem

| Problem | Result |
| --- | --- |
| Extra spaces, `$` and `AUD`, thousands commas, `6 pcs` | Fixed, with the original shown underneath |
| Empty rows and exact duplicates | Removed and counted |
| Title lines above the headers | Skipped |
| Missing values, `POA`, `In stock`, `1.299,00`, repeated SKUs | Flagged for you to fix |
| Rows still flagged at export | Left out of the download |

## Where to change things

- **Supplier column names it recognises:** `FIELD_SYNONYMS` in `python-service/column_matcher.py`
- **Cleaning and checking rules:** `python-service/product_cleaner.py`
- **Saved matchings:** `web/data/templates.json`, created on the first save
- **Colours and fonts:** the top of `web/public/styles.css`

## Before putting it online

It only accepts connections from your own computer. It has no logins, and saved matchings are shared by everyone who uses it, so add both before hosting it.
