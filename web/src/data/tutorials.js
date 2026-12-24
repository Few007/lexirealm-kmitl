const tutorials = {
  function: {
    zone: "function",
    title: "แท่นคัมภีร์ฝึกคิด · Language Function",
    prompt: "I'm sorry I spilled coffee on your notes.",
    highlight: "I'm sorry",
    highlightReason: "ผู้พูดขอโทษ",
    rule: "ตอบรับคำขอโทษอย่างสุภาพ ไม่ถือโทษ",
    answer: "Never mind. It happens.",
    reason: "ประโยคนี้ตอบรับคำขอโทษด้วยน้ำเสียงผ่อนคลายและไม่ตัดสินผู้ขอโทษ",
  },
  grammar: {
    zone: "grammar",
    title: "แท่นคัมภีร์ฝึกคิด · Grammar",
    prompt: "She ___ to the library yesterday.",
    highlight: "yesterday",
    highlightReason: "คำบอกเวลาอดีต",
    rule: "เจออดีตใช้ Past Simple (V.2)",
    answer: "went",
    reason: "เปลี่ยนจาก go เป็น went เมื่อประโยคอยู่ในอดีต",
  },
  reading: {
    zone: "reading",
    title: "แท่นคัมภีร์ฝึกคิด · Reading",
    prompt: "The workshop was expensive. However, every student said it was worth the price.",
    highlight: "However,",
    highlightReason: "คำเชื่อมขัดแย้ง",
    rule: "ประโยคหลังมีความหมายตรงข้ามกับประโยคแรก",
    answer: "ถึงราคาจะแพง แต่ผู้เรียนมองว่าคุ้มค่ามาก",
    reason: "However เชื่อมความแพงกับประโยคที่ประเมินว่าคุ้มค่า",
  },
  writing: {
    zone: "writing",
    title: "แท่นคัมภีร์ฝึกคิด · Writing",
    prompt: "___ it rained heavily, the team finished the project on time.",
    highlight: "it rained heavily",
    highlightReason: "เป็นประโยค S + V",
    rule: "Although + S+V ส่วน Despite + คำนาม/V.ing",
    answer: "Although",
    reason: "ช่วงหลังมีประโยค S+V จึงใช้ Although",
  },
};

export const LESSON_SUMMARIES = {
  function: {
    title: "Language Function",
    sections: [
      {
        id: "function-table",
        title: "สถานการณ์และคำตอบสุภาพ",
        type: "table",
        columns: ["สถานการณ์", "พูดอย่างไร", "คำตอบ"],
        rows: [
          ["ขอโทษ / ตอบรับ", "I'm sorry / My bad", "Never mind. / That's alright. / No worries."],
          ["ขอร้อง / ขออนุญาต", "Could you...? / Would you mind + V.ing?", "Sure. / Of course. / Not at all. (แปลว่าได้ ไม่รังเกียจ)"],
          ["เสนอแนะ / ชวน", "Why don't we...? / How about + V.ing?", "Sounds great! / Let's do it."],
          ["ปฏิเสธสุภาพ", "I'm afraid I can't... / Maybe next time.", "—"],
          ["ให้คำแนะนำ", "You should... / If I were you, I'd...", "—"],
          ["ยินดี / ปลอบใจ", "Congratulations! / Cheer up! You'll do better next time.", "—"],
        ],
      },
      {
        id: "function-trick",
        title: "ทริค",
        type: "cards",
        cards: [
          { title: "เช็กน้ำเสียงก่อนตอบ", body: "คุยกับอาจารย์หรือคนแปลกหน้าใช้รูปสุภาพ Could / Would" },
        ],
      },
    ],
  },
  grammar: {
    title: "Grammar",
    sections: [
      {
        id: "tenses",
        title: "(ก) 12 Tenses & คำบอกเวลา",
        type: "table",
        columns: ["Tense", "โครงสร้าง", "คำบอกเวลา / จุดจับ"],
        rows: [
          ["Present Simple", "S + V.1 (s/es)", "always, usually, often, sometimes, every day"],
          ["Present Continuous", "S + is/am/are + V.ing", "now, right now, at the moment, Look!, Listen!"],
          ["Present Perfect", "S + has/have + V.3", "since, for, already, yet, just, ever, never, so far"],
          ["Present Perfect Cont.", "S + has/have + been + V.ing", "for ... now, all morning, since ... (เน้นทำต่อเนื่อง)"],
          ["Past Simple", "S + V.2", "yesterday, last..., ...ago, in 2020"],
          ["Past Continuous", "S + was/were + V.ing", "while, as, at 8 p.m. yesterday"],
          ["Past Perfect", "S + had + V.3", "before, after, by the time (เกิดก่อน Past Simple)"],
          ["Past Perfect Cont.", "S + had + been + V.ing", "for ... before + Past Simple"],
          ["Future Simple", "S + will + V.inf", "tomorrow, next..., soon, in the future"],
          ["Future Continuous", "S + will be + V.ing", "at this time tomorrow, at 9 a.m. tomorrow"],
          ["Future Perfect", "S + will have + V.3", "by tomorrow, by next year, by the time + Present Simple"],
          ["Future Perfect Cont.", "S + will have been + V.ing", "for ... by tomorrow / next year"],
        ],
      },
      {
        id: "helpers",
        title: "(ข) กริยาหลัง be / have / do / Modal",
        type: "table",
        columns: ["กริยาช่วย", "รูปกริยาที่ตามมา", "ความหมาย/วิธีสังเกต"],
        rows: [
          ["be (am/is/are/was/were/be/been/being)", "+ V.ing", "กำลังกระทำ (Active)"],
          ["be (am/is/are/was/were/be/been/being)", "+ V.3", "ถูกกระทำ (Passive Voice)"],
          ["have / has / had", "+ V.3", "Perfect (ทำเสร็จ/เกิดมาถึงจุดนั้น)"],
          ["do / does / did", "+ V.inf", "กริยาไม่ผัน (ไม่เติม -s/-ed/-ing)"],
          ["Modal (will, would, can, could, may, might, must, should)", "+ V.inf", "กริยาไม่ผัน"],
        ],
      },
      {
        id: "if-clause",
        title: "(ค) สูตร If-Clause",
        type: "table",
        columns: ["Type", "ประโยค If (เงื่อนไข)", "ประโยคหลัก (ผล)", "ใช้ตอนไหน + ตัวอย่าง"],
        rows: [
          ["Type 0", "Present Simple (V.1)", "Present Simple (V.1)", "ความจริงเสมอ (If you heat ice, it melts.)"],
          ["Type 1", "Present Simple (V.1)", "will + V.inf", "เป็นไปได้จริงในอนาคต (If it rains, I will stay home.)"],
          ["Type 2", "Past Simple (V.2 / were)", "would + V.inf", "สมมติไม่จริงในปัจจุบัน (If I were you, I would study.)"],
          ["Type 3", "Past Perfect (had + V.3)", "would have + V.3", "เสียดายอดีต แก้ไม่ได้แล้ว (If she had studied, she would have passed.)"],
        ],
      },
      {
        id: "grammar-extra",
        title: "(ง) หัวข้อเสริมที่ออกสอบบ่อย",
        type: "cards",
        cards: [
          { title: "Passive Voice", body: "ใช้ be (ผันตาม tense เดิม) + V.3 เช่น is/are + V.3 (Present), was/were + V.3 (Past), has/have been + V.3 (Perfect)" },
          { title: "Relative Clauses", body: "who (คน/ประธาน), whom (คน/กรรม), whose (ความเป็นเจ้าของ + นาม), which (ของ/สัตว์), that (คน/ของ ห้ามใช้หลังคอมมา)" },
          { title: "Reported Speech", body: "ปกติถอย tense 1 ขั้น (am/is→was, V.1→V.2, will→would) ยกเว้นความจริงทั่วไป/วิทยาศาสตร์ไม่ต้องถอย" },
          { title: "Adj vs Adv", body: "Adj ขยายคำนามหรือตามหลัง be/look/feel/seem | Adv (มักลงท้าย -ly) ขยายกริยา หรือ Adj/Adv อื่น" },
          { title: "Comparative / Superlative", body: "ขั้นกว่า (-er / more ... than) | ขั้นสุด (the -est / the most ...)" },
          { title: "ทริคกันพลาด", body: "มี have + been + V.ing = Perfect Continuous; มี be + V.3 หลัง Modal = Modal + be + V.3 (Passive)" },
          { title: "ทริค If-Clause", body: "Type 2 ใช้ were ได้กับทุกประธาน (I/he/she/it) และ unless แปลว่า if ... not" },
        ],
      },
    ],
  },
  reading: {
    title: "Reading",
    sections: [
      {
        id: "transitions",
        title: "(ก) คำเชื่อมที่เจอบ่อย",
        type: "cards",
        cards: [
          { title: "ขัดแย้ง", body: "however, but, although, though, even though, despite, in spite of, whereas" },
          { title: "เหตุ-ผล", body: "therefore, thus, consequently, so, as a result, because, since, due to" },
          { title: "เพิ่มเติม", body: "moreover, furthermore, in addition, besides, also" },
          { title: "ยกตัวอย่าง", body: "for example, for instance, such as, including" },
        ],
      },
      {
        id: "reading-tips",
        title: "(ข) ทริคอ่านไว",
        type: "cards",
        cards: [
          { title: "Scanning", body: "หาข้อมูลเจาะจง: กวาดตาหาตัวเลข วันที่ ชื่อเฉพาะ แล้วอ่านประโยครอบคำนั้น" },
          { title: "Main Idea", body: "เช็กประโยคแรกและประโยคท้ายของย่อหน้าเพื่อจับใจความหลัก" },
          { title: "Pronoun Reference", body: "คำว่า it/they/this แทนอะไร: ย้อนกลับไปอ่านคำนามในประโยคก่อนหน้า" },
          { title: "Inference", body: "เลือกข้อที่มีหลักฐานรองรับในเรื่อง อย่าคิดเกินเรื่อง" },
        ],
      },
    ],
  },
  writing: {
    title: "Writing",
    sections: [
      {
        id: "connector-structures",
        title: "(ก) คำเชื่อมที่ชอบสลับผิด",
        type: "table",
        columns: ["คำเชื่อม", "โครงสร้างที่ต้องตามมา"],
        rows: [
          ["Although / Even though / Though", "+ S + V (ประโยคเต็ม)"],
          ["Despite / In spite of", "+ N. / V.ing / the fact that + S+V"],
          ["Because / Since / As", "+ S + V"],
          ["Because of / Due to", "+ N. / V.ing"],
          ["; however, / . However,", "คั่น 2 ประโยค (เช็กเครื่องหมายวรรคตอน)"],
        ],
      },
      {
        id: "error-id",
        title: "(ข) เช็กลิสต์จับผิดประโยค",
        type: "cards",
        cards: [
          { title: "ประธาน-กริยา", body: "S-V Agreement: Each/Everyone + กริยาเอกพจน์" },
          { title: "รูปกริยาและ Tense", body: "กริยาหลัง be/have/Modal ถูกไหม และ Tense สอดคล้องกันทั้งประโยคไหม" },
          { title: "โครงสร้างขนาน", body: "คำหน้า-หลัง and/or/but ต้องเป็นชนิดคำเดียวกัน" },
          { title: "ชนิดคำ", body: "ตำแหน่งนี้ควรเป็น Adj หรือ Adv / Noun หรือ Verb" },
        ],
      },
    ],
  },
};

export default tutorials;
