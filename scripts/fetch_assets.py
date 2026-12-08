#!/usr/bin/env python3
"""
Download 50+ MIT-licensed 3D PNG (with Flat SVG fallback) assets from
microsoft/fluentui-emoji (main branch) into public/assets/items/.

Also regenerates src/data/assetManifest.ts from verified local files.
"""

from __future__ import annotations

import json
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable
from urllib.parse import quote

import requests
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
ITEMS_DIR = ROOT_DIR / "public" / "assets" / "items"
MANIFEST_PATH = ROOT_DIR / "src" / "data" / "assetManifest.ts"

RAW_BASE = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets"
API_BASE = "https://api.github.com/repos/microsoft/fluentui-emoji/contents/assets"
MIN_BYTES = 1024
TIMEOUT_SECONDS = 20


@dataclass(frozen=True)
class AssetSpec:
    item_id: str
    filename: str
    word_vi: str
    category: str
    emoji_folders: tuple[str, ...]


# 50 items across familiar preschool themes (15 animals + 12 fruits/food + 10 vehicles + 13 objects/nature)
ASSET_SPECS: tuple[AssetSpec, ...] = (
    # 1. Động vật (15)
    AssetSpec("con-meo", "con-meo.png", "Con mèo", "animal", ("Cat", "Cat face")),
    AssetSpec("con-cho", "con-cho.png", "Con chó", "animal", ("Dog", "Dog face")),
    AssetSpec("con-vit", "con-vit.png", "Con vịt", "animal", ("Duck",)),
    AssetSpec("con-ga", "con-ga.png", "Con gà", "animal", ("Rooster", "Chicken")),
    AssetSpec("con-voi", "con-voi.png", "Con voi", "animal", ("Elephant",)),
    AssetSpec("con-bo-sua", "con-bo-sua.png", "Con bò sữa", "animal", ("Cow", "Cow face")),
    AssetSpec("con-lon", "con-lon.png", "Con lợn", "animal", ("Pig", "Pig face")),
    AssetSpec("con-tho", "con-tho.png", "Con thỏ", "animal", ("Rabbit", "Rabbit face")),
    AssetSpec("con-khi", "con-khi.png", "Con khỉ", "animal", ("Monkey", "Monkey face")),
    AssetSpec("con-su-tu", "con-su-tu.png", "Con sư tử", "animal", ("Lion",)),
    AssetSpec("con-ca", "con-ca.png", "Con cá", "animal", ("Tropical fish", "Fish")),
    AssetSpec("con-rua", "con-rua.png", "Con rùa", "animal", ("Turtle",)),
    AssetSpec("con-chim", "con-chim.png", "Con chim", "animal", ("Bird",)),
    AssetSpec("con-ech", "con-ech.png", "Con ếch", "animal", ("Frog",)),
    AssetSpec("con-buom", "con-buom.png", "Con bướm", "animal", ("Butterfly",)),
    # 2. Hoa quả & Đồ ăn (12)
    AssetSpec("qua-tao", "qua-tao.png", "Quả táo", "fruit", ("Red apple",)),
    AssetSpec("qua-chuoi", "qua-chuoi.png", "Quả chuối", "fruit", ("Banana",)),
    AssetSpec("qua-cam", "qua-cam.png", "Quả cam", "fruit", ("Tangerine",)),
    AssetSpec("qua-dua-hau", "qua-dua-hau.png", "Quả dưa hấu", "fruit", ("Watermelon",)),
    AssetSpec("qua-nho", "qua-nho.png", "Quả nho", "fruit", ("Grapes",)),
    AssetSpec("qua-dau-tay", "qua-dau-tay.png", "Quả dâu tây", "fruit", ("Strawberry",)),
    AssetSpec("qua-dua", "qua-dua.png", "Quả dứa", "fruit", ("Pineapple",)),
    AssetSpec("banh-kem", "banh-kem.png", "Bánh kem", "food", ("Birthday cake", "Shortcake")),
    AssetSpec("hop-sua", "hop-sua.png", "Ly sữa", "food", ("Glass of milk", "Beverage box")),
    AssetSpec("qua-trung", "qua-trung.png", "Quả trứng", "food", ("Egg",)),
    AssetSpec("que-kem", "que-kem.png", "Que kem", "food", ("Soft ice cream", "Ice cream")),
    AssetSpec("ca-rot", "ca-rot.png", "Cà rốt", "food", ("Carrot",)),
    # 3. Phương tiện (10)
    AssetSpec("o-to", "o-to.png", "Ô tô", "vehicle", ("Automobile",)),
    AssetSpec("xe-buyt", "xe-buyt.png", "Xe buýt", "vehicle", ("Bus",)),
    AssetSpec("tau-hoa", "tau-hoa.png", "Tàu hỏa", "vehicle", ("Locomotive", "Train")),
    AssetSpec("may-bay", "may-bay.png", "Máy bay", "vehicle", ("Airplane",)),
    AssetSpec("con-thuyen", "con-thuyen.png", "Con thuyền", "vehicle", ("Sailboat", "Ship")),
    AssetSpec("xe-dap", "xe-dap.png", "Xe đạp", "vehicle", ("Bicycle",)),
    AssetSpec("xe-cuu-hoa", "xe-cuu-hoa.png", "Xe cứu hỏa", "vehicle", ("Fire engine",)),
    AssetSpec("xe-canh-sat", "xe-canh-sat.png", "Xe cảnh sát", "vehicle", ("Police car",)),
    AssetSpec("ten-lua", "ten-lua.png", "Tên lửa", "vehicle", ("Rocket",)),
    AssetSpec("truc-thang", "truc-thang.png", "Trực thăng", "vehicle", ("Helicopter",)),
    # 4. Đồ vật & Thiên nhiên (13)
    AssetSpec("mat-troi", "mat-troi.png", "Mặt trời", "nature", ("Sun", "Sun with face")),
    AssetSpec("mat-trang", "mat-trang.png", "Mặt trăng", "nature", ("Crescent moon",)),
    AssetSpec("ngoi-sao", "ngoi-sao.png", "Ngôi sao", "nature", ("Star",)),
    AssetSpec("dam-may", "dam-may.png", "Đám mây", "nature", ("Cloud",)),
    AssetSpec("cau-vong", "cau-vong.png", "Cầu vồng", "nature", ("Rainbow",)),
    AssetSpec("bong-hoa", "bong-hoa.png", "Bông hoa", "nature", ("Blossom", "Sunflower", "Hibiscus")),
    AssetSpec("cai-cay", "cai-cay.png", "Cái cây", "nature", ("Deciduous tree",)),
    AssetSpec("ngoi-nha", "ngoi-nha.png", "Ngôi nhà", "object", ("House",)),
    AssetSpec("qua-bong", "qua-bong.png", "Quả bóng", "object", ("Soccer ball",)),
    AssetSpec("quyen-sach", "quyen-sach.png", "Quyển sách", "object", ("Open book", "Blue book")),
    AssetSpec("but-chi", "but-chi.png", "Bút chì", "object", ("Pencil",)),
    AssetSpec("dong-ho", "dong-ho.png", "Đồng hồ", "object", ("Alarm clock",)),
    AssetSpec("cai-o", "cai-o.png", "Cái ô", "object", ("Umbrella", "Umbrella with rain drops")),
    # 5. Bổ sung Động vật, Hoa quả, Phương tiện & Thời tiết (11)
    AssetSpec("con-ong", "con-ong.png", "Con ong", "animal", ("Honeybee",)),
    AssetSpec("con-cuu", "con-cuu.png", "Con cừu", "animal", ("Ewe",)),
    AssetSpec("con-gau", "con-gau.png", "Con gấu", "animal", ("Bear",)),
    AssetSpec("banh-mi", "banh-mi.png", "Bánh mì", "food", ("Bread",)),
    AssetSpec("qua-le", "qua-le.png", "Quả lê", "fruit", ("Pear",)),
    AssetSpec("xe-may", "xe-may.png", "Xe máy", "vehicle", ("Motor scooter",)),
    AssetSpec("troi-mua", "troi-mua.png", "Trời mưa", "nature", ("Cloud with rain",)),
    AssetSpec("bong-tuyet", "bong-tuyet.png", "Bông tuyết", "nature", ("Snowflake",)),
    AssetSpec("tia-chop", "tia-chop.png", "Tia chớp", "nature", ("High voltage",)),
    AssetSpec("ngon-nui", "ngon-nui.png", "Ngọn núi", "nature", ("Mountain",)),
    AssetSpec("song-bien", "song-bien.png", "Sóng biển", "nature", ("Water wave",)),
    # 6. Đồ dùng trong nhà (10)
    AssetSpec("cai-ghe", "cai-ghe.png", "Cái ghế", "household", ("Chair",)),
    AssetSpec("cai-giuong", "cai-giuong.png", "Cái giường", "household", ("Bed",)),
    AssetSpec("tivi", "tivi.png", "Ti vi", "household", ("Television",)),
    AssetSpec("ban-chai", "ban-chai.png", "Bàn chải", "household", ("Toothbrush",)),
    AssetSpec("cai-coc", "cai-coc.png", "Cái cốc", "household", ("Cup with straw",)),
    AssetSpec("cai-bat", "cai-bat.png", "Cái bát", "household", ("Bowl with spoon",)),
    AssetSpec("cai-thia", "cai-thia.png", "Cái thìa", "household", ("Spoon",)),
    AssetSpec("chia-khoa", "chia-khoa.png", "Chìa khóa", "household", ("Key",)),
    AssetSpec("den-pin", "den-pin.png", "Đèn pin", "household", ("Flashlight",)),
    AssetSpec("binh-sua", "binh-sua.png", "Bình sữa", "household", ("Baby bottle",)),
    # 7. Bộ phận cơ thể & Quần áo (9)
    AssetSpec("doi-mat", "doi-mat.png", "Đôi mắt", "body_cloth", ("Eyes",)),
    AssetSpec("ban-tay", "ban-tay.png", "Bàn tay", "body_cloth", ("Raised hand",)),
    AssetSpec("ban-chan", "ban-chan.png", "Bàn chân", "body_cloth", ("Foot",)),
    AssetSpec("cai-ao", "cai-ao.png", "Cái áo", "body_cloth", ("T-shirt",)),
    AssetSpec("cai-quan", "cai-quan.png", "Cái quần", "body_cloth", ("Jeans",)),
    AssetSpec("cai-mu", "cai-mu.png", "Cái mũ", "body_cloth", ("Billed cap",)),
    AssetSpec("doi-giay", "doi-giay.png", "Đôi giày", "body_cloth", ("Running shoe",)),
    AssetSpec("kinh-mat", "kinh-mat.png", "Kính mắt", "body_cloth", ("Glasses",)),
    AssetSpec("doi-tat", "doi-tat.png", "Đôi tất", "body_cloth", ("Socks",)),
    # 8. Nghề nghiệp gần gũi (6)
    AssetSpec("bac-si", "bac-si.png", "Bác sĩ", "profession", ("Health worker",)),
    AssetSpec("co-giao", "co-giao.png", "Cô giáo", "profession", ("Teacher",)),
    AssetSpec("chu-cong-an", "chu-cong-an.png", "Chú công an", "profession", ("Police officer",)),
    AssetSpec("linh-cuu-hoa", "linh-cuu-hoa.png", "Lính cứu hỏa", "profession", ("Firefighter",)),
    AssetSpec("dau-bep", "dau-bep.png", "Đầu bếp", "profession", ("Cook",)),
    AssetSpec("phi-hanh-gia", "phi-hanh-gia.png", "Phi hành gia", "profession", ("Astronaut",)),
    # 9. Kỹ năng sống, Vệ sinh, An toàn & Đồ dùng bổ sung (26)
    AssetSpec("ao-khoac", "ao-khoac.png", "Áo khoác", "body_cloth", ("Coat",)),
    AssetSpec("xa-phong", "xa-phong.png", "Xà phòng", "household", ("Soap",)),
    AssetSpec("but-mau", "but-mau.png", "Bút màu", "object", ("Crayon", "Artist palette")),
    AssetSpec("mu-bao-hiem", "mu-bao-hiem.png", "Mũ bảo hiểm", "body_cloth", ("Rescue workers helmet", "Helmet with white cross", "Safety vest")),
    AssetSpec("thung-rac", "thung-rac.png", "Thùng rác", "household", ("Wastebasket",)),
    AssetSpec("gio-do-choi", "gio-do-choi.png", "Giỏ đồ chơi", "household", ("Basket",)),
    AssetSpec("keo-mut", "keo-mut.png", "Kẹo mút", "food", ("Lollipop",)),
    AssetSpec("khan-giay", "khan-giay.png", "Khăn giấy", "household", ("Roll of paper",)),
    AssetSpec("giot-nuoc", "giot-nuoc.png", "Giọt nước", "nature", ("Droplet",)),
    AssetSpec("hoa-heo", "hoa-heo.png", "Hoa bị héo", "lifeskills", ("Wilted flower",)),
    AssetSpec("bien-dung-lai", "bien-dung-lai.png", "Dừng lại", "lifeskills", ("Stop sign", "Octagonal sign")),
    AssetSpec("di-qua-duong", "di-qua-duong.png", "Đi qua đường", "lifeskills", ("Pedestrian", "Person walking")),
    AssetSpec("di-ngu", "di-ngu.png", "Đi ngủ", "lifeskills", ("Person in bed", "Sleeping face")),
    AssetSpec("o-cam-dien", "o-cam-dien.png", "Ổ cắm điện", "lifeskills", ("Electric plug",)),
    AssetSpec("bep-lua", "bep-lua.png", "Ngọn lửa", "nature", ("Fire",)),
    AssetSpec("khong-cham", "khong-cham.png", "Không chạm", "lifeskills", ("Prohibited", "No entry")),
    AssetSpec("canh-bao", "canh-bao.png", "Cảnh báo", "lifeskills", ("Warning",)),
    AssetSpec("bi-sot", "bi-sot.png", "Bị sốt", "lifeskills", ("Face with thermometer",)),
    AssetSpec("om-an-ui", "om-an-ui.png", "Ôm an ủi", "lifeskills", ("People hugging", "Smiling face with hearts")),
    AssetSpec("mat-buon", "mat-buon.png", "Bạn buồn", "lifeskills", ("Crying face", "Pensive face")),
    AssetSpec("cam-on", "cam-on.png", "Cảm ơn", "lifeskills", ("Folded hands",)),
    AssetSpec("hop-qua", "hop-qua.png", "Hộp quà", "object", ("Wrapped gift",)),
    AssetSpec("cai-keo", "cai-keo.png", "Cái kéo", "household", ("Scissors",)),
    AssetSpec("rang-xinh", "rang-xinh.png", "Răng xinh", "body_cloth", ("Tooth",)),
    AssetSpec("hat-xi", "hat-xi.png", "Hắt xì", "lifeskills", ("Sneezing face",)),
    AssetSpec("buc-tranh", "buc-tranh.png", "Bức tranh", "object", ("Framed picture", "Artist palette")),
)


def is_valid_image_bytes(data: bytes, expected_ext: str) -> bool:
    if len(data) <= MIN_BYTES:
        return False
    if expected_ext == ".png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if expected_ext == ".svg":
        head = data[:512].decode("utf-8", errors="ignore").lower()
        return "<svg" in head
    return False


def verify_file_on_disk(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size <= MIN_BYTES:
        return False
    ext = path.suffix.lower()
    raw = path.read_bytes()
    if not is_valid_image_bytes(raw, ext):
        return False
    if ext == ".png":
        try:
            with Image.open(path) as img:
                img.verify()
        except Exception:
            return False
    return True


def candidate_urls_for_folder(folder: str) -> Iterable[tuple[str, str]]:
    slug = folder.lower().replace(" ", "_")
    encoded_folder = quote(folder)
    yield f"{RAW_BASE}/{encoded_folder}/3D/{slug}_3d.png", ".png"
    yield f"{RAW_BASE}/{encoded_folder}/Default/3D/{slug}_3d_default.png", ".png"
    yield f"{RAW_BASE}/{encoded_folder}/Flat/{slug}_flat.svg", ".svg"


def discover_via_github_api(session: requests.Session, folder: str) -> list[tuple[str, str]]:
    """Query GitHub API when filename slug differs from folder name."""
    encoded_folder = quote(folder)
    discovered: list[tuple[str, str]] = []
    for subpath, ext in (("3D", ".png"), ("Default/3D", ".png"), ("Flat", ".svg")):
        url = f"{API_BASE}/{encoded_folder}/{subpath}"
        try:
            resp = session.get(url, timeout=TIMEOUT_SECONDS)
            if resp.status_code != 200:
                continue
            entries = resp.json()
            if isinstance(entries, list):
                for entry in entries:
                    if entry.get("type") == "file" and str(entry.get("name", "")).endswith(ext):
                        dl_url = entry.get("download_url")
                        if dl_url:
                            discovered.append((dl_url, ext))
        except Exception:
            continue
    return discovered


def download_asset(session: requests.Session, spec: AssetSpec) -> tuple[bool, Path | None, str]:
    target_png = ITEMS_DIR / spec.filename
    target_svg = target_png.with_suffix(".svg")

    if verify_file_on_disk(target_png):
        return True, target_png, "cached"
    if verify_file_on_disk(target_svg):
        return True, target_svg, "cached-svg"

    errors: list[str] = []

    for folder in spec.emoji_folders:
        urls = list(candidate_urls_for_folder(folder))
        for url, ext in urls:
            try:
                resp = session.get(url, timeout=TIMEOUT_SECONDS)
                if resp.status_code == 200 and is_valid_image_bytes(resp.content, ext):
                    out_path = target_png if ext == ".png" else target_svg
                    out_path.write_bytes(resp.content)
                    if verify_file_on_disk(out_path):
                        return True, out_path, f"downloaded ({folder}{ext})"
                    out_path.unlink(missing_ok=True)
                    errors.append(f"{folder}{ext}: failed PIL verify")
                else:
                    errors.append(f"{folder}{ext}: HTTP {resp.status_code}")
            except requests.RequestException as exc:
                errors.append(f"{folder}{ext}: {exc}")

        # Fallback: inspect folder via GitHub API in case file slug differs
        for url, ext in discover_via_github_api(session, folder):
            try:
                resp = session.get(url, timeout=TIMEOUT_SECONDS)
                if resp.status_code == 200 and is_valid_image_bytes(resp.content, ext):
                    out_path = target_png if ext == ".png" else target_svg
                    out_path.write_bytes(resp.content)
                    if verify_file_on_disk(out_path):
                        return True, out_path, f"downloaded via API ({folder}{ext})"
                    out_path.unlink(missing_ok=True)
            except requests.RequestException as exc:
                errors.append(f"API {folder}: {exc}")

    return False, None, "; ".join(errors)


def write_asset_manifest(specs: tuple[AssetSpec, ...]) -> int:
    entries: list[str] = []
    seen_ids: set[str] = set()
    valid_count = 0

    for spec in specs:
        png_path = ITEMS_DIR / spec.filename
        svg_path = png_path.with_suffix(".svg")
        actual = png_path if verify_file_on_disk(png_path) else (svg_path if verify_file_on_disk(svg_path) else None)
        if actual is None:
            continue
        seen_ids.add(spec.item_id)
        valid_count += 1
        rel_url = f"/assets/items/{actual.name}"
        entries.append(
            f"  '{spec.item_id}': {{\n"
            f"    id: '{spec.item_id}',\n"
            f"    word: '{spec.word_vi}',\n"
            f"    category: '{spec.category}',\n"
            f"    imagePath: '{rel_url}',\n"
            f"  }},"
        )

    # Also include any custom_*.png sliced from flashcards-sheet.png
    for custom_file in sorted(ITEMS_DIR.glob("custom_*.png")):
        if not verify_file_on_disk(custom_file):
            continue
        cid = custom_file.stem
        if cid in seen_ids:
            continue
        seen_ids.add(cid)
        valid_count += 1
        entries.append(
            f"  '{cid}': {{\n"
            f"    id: '{cid}',\n"
            f"    word: '{cid}',\n"
            f"    category: 'custom',\n"
            f"    imagePath: '/assets/items/{custom_file.name}',\n"
            f"  }},"
        )

    content = (
        "/**\n"
        " * Auto-generated offline asset manifest for /assets/items/.\n"
        " * Generated by scripts/fetch_assets.py\n"
        " */\n\n"
        "export interface AssetManifestEntry {\n"
        "  id: string;\n"
        "  word: string;\n"
        "  category: 'animal' | 'fruit' | 'food' | 'vehicle' | 'nature' | 'object' | 'household' | 'body_cloth' | 'profession' | 'lifeskills' | 'custom';\n"
        "  imagePath: string;\n"
        "}\n\n"
        "export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {\n"
        + "\n".join(entries)
        + "\n};\n"
    )
    MANIFEST_PATH.write_text(content, encoding="utf-8")
    return valid_count


def main() -> int:
    ITEMS_DIR.mkdir(parents=True, exist_ok=True)
    session = requests.Session()
    session.headers.update({"User-Agent": "BeVuiHoc-AssetFetcher/1.0"})

    successes = 0
    failures: list[tuple[AssetSpec, str]] = []

    print(f"Fetching {len(ASSET_SPECS)} FluentUI Emoji assets into {ITEMS_DIR} ...")
    for idx, spec in enumerate(ASSET_SPECS, start=1):
        ok, path, detail = download_asset(session, spec)
        if ok and path is not None:
            size_kb = path.stat().st_size / 1024
            print(f"[{idx:02d}/{len(ASSET_SPECS)}] OK   {path.name:<22} ({size_kb:5.1f} KB) - {detail}")
            successes += 1
        else:
            print(f"[{idx:02d}/{len(ASSET_SPECS)}] FAIL {spec.filename:<22} - {detail}")
            failures.append((spec, detail))

    manifest_count = write_asset_manifest(ASSET_SPECS)

    print("\n=== ASSET FETCH SUMMARY ===")
    print(f"Target specs      : {len(ASSET_SPECS)}")
    print(f"Valid downloaded  : {successes}")
    print(f"Failed            : {len(failures)}")
    print(f"Manifest entries  : {manifest_count} -> {MANIFEST_PATH}")

    if failures:
        print("\nFailed items:")
        for spec, err in failures:
            print(f"  - {spec.item_id} ({spec.emoji_folders}): {err}")
        return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
