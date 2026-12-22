# Import Mapper

Turns messy supplier CSVs into clean product files. Upload a file, match its columns to your product fields, fix anything flagged, and download the result.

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
