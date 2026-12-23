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

export default tutorials;
