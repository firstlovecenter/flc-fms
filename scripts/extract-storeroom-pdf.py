"""Extract items + photos from a storeroom inventory PDF (one item per page).

usage: python scripts/extract-storeroom-pdf.py <inventory.pdf> <out-dir>
Writes <out-dir>/items.json and <out-dir>/<n>.<ext> photos.
"""
import json, os, re, sys
import fitz  # PyMuPDF

FIELDS = ["Item Name", "Category", "Unit", "Storage Location", "Date Updated"]

def field(lines, label):
    try:
        return lines[lines.index(label) + 1].strip()
    except (ValueError, IndexError):
        return None

def main(pdf, out):
    os.makedirs(out, exist_ok=True)
    doc = fitz.open(pdf)
    items = []
    for page in doc:
        lines = [l.strip() for l in page.get_text().splitlines() if l.strip()]
        if "ABOUT THIS ITEM" not in lines or "Item Name" not in lines:
            continue
        i = lines.index("ABOUT THIS ITEM")
        j = lines.index("QUANTITY")
        # Description runs from after the heading until the repeated title line before QUANTITY.
        desc = " ".join(lines[i + 1 : j - 1])
        qty_line = lines[j + 1]
        m = re.match(r"(\d+)", qty_line)
        item = {
            "name": field(lines, "Item Name"),
            "description": desc,
            "category": field(lines, "Category"),
            "unit": field(lines, "Unit"),
            "quantity": int(m.group(1)) if m else 1,
            "location": field(lines, "Storage Location"),
            "page": page.number + 1,
            "image": None,
        }
        imgs = page.get_images(full=True)
        if imgs:
            info = doc.extract_image(imgs[0][0])
            fname = f"{len(items) + 1:02d}.{info['ext']}"
            with open(os.path.join(out, fname), "wb") as f:
                f.write(info["image"])
            item["image"] = fname
        items.append(item)
    with open(os.path.join(out, "items.json"), "w", encoding="utf-8") as f:
        json.dump(items, f, indent=2, ensure_ascii=False)
    print(f"{len(items)} items -> {out}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
