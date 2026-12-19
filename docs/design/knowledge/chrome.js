// แถบเมนูซ้ายและแถบสลับแบบ (จำลองของจริง ไว้เทียบดีไซน์)
document.getElementById('side').innerHTML = `
<div class="brand"><i>✦</i>CipherTheSeo</div>
<label>โปรเจ็กต์</label><div class="proj">ร้านเลเซอร์ตัวอย่าง ▾</div>
<a href="#">ภาพรวม</a><h6>เตรียม</h6><a class="on" href="#">ข้อมูลธุรกิจ</a><a href="#">เว็บไซต์</a><a href="#">ตรวจเว็บ</a>
<h6>วางแผน</h6><a href="#">Topical Map</a><a href="#">คีย์เวิร์ด</a><h6>เขียน</h6><a href="#">คิวเขียน</a><a href="#">บทความ</a>
<h6>เผยแพร่</h6><a href="#">ปฏิทิน (Autoblog)</a><a href="#">รายงาน</a>`;
const names = { a2: "แบบ A ดีไซน์ใหม่ (ถามทีละเรื่อง)", a: 'แบบ A ถามทีละเรื่อง', b: 'แบบ B สแกนแล้วตรวจรวด', c: 'แบบ C แฟ้มข้อมูล' };
const me = location.pathname.match(/knowledge-(a2|[abc])/)?.[1];
document.getElementById('demo').innerHTML = `<span>ตัวอย่างดีไซน์ (ข้อมูลจำลอง) · ${names[me]}</span><span><a href="index.html">ดูทั้ง 3 แบบ</a> · ${["a2","a","b","c"].map(k => `<a href="knowledge-${k}.html">${k === "a2" ? "A ใหม่" : k.toUpperCase()}</a>`).join(' · ')}</span>`;
