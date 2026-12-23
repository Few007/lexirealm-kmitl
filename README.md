# Exam Quest RPG — เกมตะลุยข้อสอบภาษาอังกฤษ 4 โซน

ต้นแบบเกม RPG 2D แนว Pixel Art ที่ทำงานบน HTML5 `<canvas>` + HTML/CSS Overlay ตามโครงสร้างที่ออกแบบไว้ พร้อม **โหมดจอรอง (คอม + มือถือ) แบบ Real-time Sync** และ **สมุด Mistake Grimoire** แยกตาม 4 โซน

## โครงสร้างไฟล์

- `index.html` — หน้าเกมหลักบนคอม (แผนที่ 40×30 tiles, กล่องคำถาม Overlay, HUD, สมุดจด, QR Code เชื่อมมือถือ)
- `grimoire.html` — หน้าจอรองสำหรับมือถือ (**Mistake Grimoire**) สไตล์กระดาษเก่า/สมุดเวทย์ แยกแท็บ Function / Grammar / Reading / Writing
- `questions.json` — คลังข้อสอบ 20 ข้อ (80 คะแนน) แยกจากโค้ดเกม เพิ่ม/แก้ข้อสอบได้ทันที
- `game.js` — Game Loop, ระบบเดิน/ชน, ซ่อมสะพานขาดแบบ Dynamic Tile Array (`0` → `11`), Minimap, และระบบตอบคำถาม
- `sprites.js` — สไปรต์ Pixel Art 16×16 (ฮีโร่, สไลม์, ก็อบลิน, ค้างคาว, หมาป่า, โกเลม, ผีบรรณารักษ์, นกฮูก, บอสมังกร, NPC 5 ตัว)
- `sync.js` — ตัวเชื่อม Real-time Sync (รองรับ Server SSE ในตัว, BroadcastChannel ข้ามแท็บ, และ Firebase Realtime Database)
- `server.js` — เซิร์ฟเวอร์ Node.js ไม่ต้องติดตั้ง package เสริม (`npm install` ไม่จำเป็น!)
- `config.js` — ตั้งค่าเวลา คะแนน และวาง `firebaseConfig` หากต้องการซิงค์ผ่านอินเทอร์เน็ตข้ามเครือข่าย
- `qr.js` — ตัวสร้าง QR Code แบบ SVG ในเครื่อง (ไม่ต้องต่อเน็ต/CDN)
- `audio.js` — เสียงเอฟเฟกต์ 8-bit ผ่าน Web Audio API

## วิธีรันใช้งาน

```bash
cd c:\sso-project\rpg-exam-game
node server.js
```

จากนั้นเปิดเบราว์เซอร์ไปที่:
- **จอคอม (เล่นเกม):** `http://localhost:3456/`
- **จอมือถือ (Mistake Grimoire):** กดปุ่ม `📱` มุมขวาบนของจอเกมเพื่อสแกน QR Code (หรือเปิดลิงก์ Wi-Fi เดียวกันที่ขึ้นในหน้าต่าง)

## วิธีควบคุม

- `WASD` / ปุ่มลูกศร — เดินสำรวจ (หรือคลิกที่พื้น/มอนสเตอร์ก็ได้)
- `E` / `Space` — คุยกับ NPC / ท้าสู้มอนสเตอร์ / ซ่อมสะพาน
- `1–4` หรือ `A–D` — เลือกคำตอบในกล่องคำถาม
- `G` — เปิด/ปิดสมุด Mistake Grimoire บนจอคอม
- คลิกป้ายโซนมุมซ้ายบน (`Func`, `Gram`, `Read`, `Writ`) — วาร์ปไปแต่ละโซนได้ทันที

## การเพิ่มข้อสอบ

เพิ่มรายการใหม่ใน `questions.json` ตามรูปแบบ:

```json
"grammar_slime_01": {
  "zone": "grammar",
  "type": "error_id",
  "monsterName": "Slime of Tenses",
  "spriteType": "slime",
  "question": "She [A] go to the market [B] yesterday [C] with her [D] best friend.",
  "choices": ["A", "B", "C", "D"],
  "answer": "A",
  "grimoire": {
    "id": "g1",
    "title": "Past Simple Tense",
    "keyword": "yesterday, last..., ago",
    "formula": "S + V.2 (go → went)",
    "note": "เจอคำบอกเวลาในอดีต กริยาต้องเปลี่ยนเป็นช่อง 2 เสมอ"
  }
}
```

## การเปิดใช้ Firebase Realtime Database (ตัวเลือกเสริมสำหรับเล่นข้ามอินเทอร์เน็ต)

แก้ไฟล์ `config.js` แล้วใส่ค่า `firebaseConfig` จาก Firebase Console จากนั้นเพิ่ม `<script>` Firebase compat SDK ใน `index.html` และ `grimoire.html` ตัว `SyncClient` ใน `sync.js` จะสลับไปใช้ Firebase ให้อัตโนมัติครับ
