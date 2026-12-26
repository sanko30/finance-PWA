"""Пост-обработка docx для совместимости с WPS/Word:
1) в футерах заменяет instrText PAGE на PAGE \\* arabic \\* MERGEFORMAT;
2) удаляет пустые <w:pgNumType/> из document.xml (элементы, которые docx-js
   пишет даже без pageNumbers и которые сбивают WPS).
"""
import re
import shutil
import sys
import zipfile

path = sys.argv[1]
tmp = path + ".tmp"

with zipfile.ZipFile(path, "r") as zin:
    items = zin.infolist()
    data = {i.filename: zin.read(i.filename) for i in items}

patched_footers = 0
for name in list(data.keys()):
    if re.match(r"word/footer\d+\.xml", name):
        xml = data[name].decode("utf-8")
        new_xml, n = re.subn(
            r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
            r"\1 PAGE \\* arabic \\* MERGEFORMAT \2",
            xml,
        )
        if n:
            data[name] = new_xml.encode("utf-8")
            patched_footers += n

doc_xml = data["word/document.xml"].decode("utf-8")
doc_xml, removed = re.subn(r"<w:pgNumType/>", "", doc_xml)

# 3) TOC: вложить кешированный результат "1" в первый PAGEREF (иначе строка
#    рендерится без номера) и удалить дублирующий обычный абзац "1. Резюме ... 1"
if "PAGEREF _Toc1" in doc_xml and "<w:t>1</w:t></w:r><w:fldChar w:fldCharType=\"end\"/>" not in doc_xml:
    doc_xml, n1 = re.subn(
        r"(<w:instrText xml:space=\"preserve\">PAGEREF _Toc1 \\h</w:instrText>)"
        r"<w:fldChar w:fldCharType=\"separate\"/>"
        r"<w:fldChar w:fldCharType=\"end\"/>",
        r'\1<w:fldChar w:fldCharType="separate"/></w:r>'
        r'<w:r><w:rPr><w:noProof/></w:rPr><w:t>1</w:t></w:r>'
        r'<w:r><w:fldChar w:fldCharType="end"/>',
        doc_xml,
    )
    dup_total = 0
    dup_pat = re.compile(
        r"<w:p><w:pPr><w:pStyle w:val=\"TOC1\"/>"
        r"<w:tabs><w:tab w:val=\"right\" w:leader=\"dot\" w:pos=\"9026\"/></w:tabs>"
        r"<w:spacing w:before=\"120\" w:after=\"60\"/></w:pPr>"
        r"<w:r><w:t>1\. Резюме</w:t></w:r>"
        r"<w:r><w:tab/></w:r>"
        r"<w:r><w:t>1</w:t></w:r></w:p>"
    )
    while True:
        doc_xml, k = dup_pat.subn("", doc_xml, count=1)
        if k == 0:
            break
        dup_total += 1
    print(f"TOC fix: cached PAGEREF result: {n1}, removed duplicate entries: {dup_total}")

data["word/document.xml"] = doc_xml.encode("utf-8")

with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for i in items:
        zout.writestr(i, data[i.filename])

shutil.move(tmp, path)
print(f"patched PAGE fields: {patched_footers}, removed empty pgNumType: {removed}")
