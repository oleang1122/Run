# แผนซ้อมวิ่ง

เว็บวางแผนและบันทึกการซ้อมวิ่งสำหรับ 2 คน ทำงานในเบราว์เซอร์ ไม่ต้องติดตั้งโปรแกรม

## ส่วนที่ 1 เปิดเว็บบน GitHub Pages
1. GitHub > New repository ชื่อ `run` เลือก **Public** แล้วกด Create repository
2. กด **uploading an existing file** ลากไฟล์ทั้งหมดในโฟลเดอร์นี้ลงไป (ไม่ใช่ตัวโฟลเดอร์) แล้วกด Commit changes
3. Settings > Pages > Source เลือก **Deploy from a branch** > Branch เลือก **main** และ **/(root)** > Save
4. รอสักครู่ เว็บจะอยู่ที่ `https://oleang1122.github.io/run/`

ถึงตรงนี้เว็บใช้ได้แล้ว แต่ข้อมูลยังแยกในแต่ละเครื่อง

## ส่วนที่ 2 ให้สองเครื่องเห็นเหมือนกัน (Firebase)
ใช้แผนฟรี **Spark** ไม่ต้องใส่บัตร ชื่อเมนูอาจต่างไปเล็กน้อยตามการอัปเดตของ Google
1. เปิด `https://console.firebase.google.com` เข้าด้วยบัญชี Google แล้วสร้างโปรเจกต์ ไม่ต้องเปิด Google Analytics
2. **Authentication** > Get started > Sign-in method > เปิด **Google** > ใส่อีเมลติดต่อ > Save
3. **Authentication** > Settings > Authorized domains > Add domain ใส่ `oleang1122.github.io`
4. **Firestore Database** > Create database > เลือกที่ตั้งใกล้ไทย เช่น Singapore > เลือก **Production mode**
5. แท็บ **Rules** ลบของเดิม วางเนื้อหาจากไฟล์ `firestore.rules` แก้ `EMAIL_1@gmail.com` และ `EMAIL_2@gmail.com` เป็นอีเมล Google ของสองคน (ตัวพิมพ์เล็ก) แล้วกด **Publish**
6. Project settings > General > Your apps > กดไอคอนเว็บ `</>` > ตั้งชื่อ > Register app แล้วดูค่า `apiKey`, `authDomain`, `projectId`, `appId`
7. ใน GitHub เปิด `config.js` กดดินสอ ใส่ 4 ค่านั้นระหว่างเครื่องหมาย `' '` แล้ว Commit

ข้อควรระวัง
- แก้อีเมลเฉพาะในหน้า Rules ของ Firebase ไม่ต้องใส่อีเมลจริงใน GitHub เพราะโค้ดเปิดเป็นสาธารณะ
- ค่าใน `config.js` เปิดเผยได้ตามการออกแบบของ Firebase สิ่งที่กันคนอื่นคือกฎในข้อ 5 ห้ามเลือก Test mode
- ห้ามอัปโหลดไฟล์ service account หรือ private key

## ส่วนที่ 3 ย้ายข้อมูลและเริ่มใช้
1. เว็บเดิม: ตั้งเป้าหมาย > คัดลอกข้อมูลสำรอง
2. เว็บใหม่: ตั้งเป้าหมาย > วาง > นำเข้า แล้วกด **เข้าสู่ระบบด้วย Google**
3. เครื่องแฟน: เปิดลิงก์ใน Safari (ไม่ใช่ในหน้าต่างของ LINE) แล้วเข้าสู่ระบบด้วยอีเมลที่ใส่ไว้ในกฎ
4. เลือกชื่อของตัวเองมุมขวาบน

ออกจากระบบแล้วข้อมูลยังค้างในเบราว์เซอร์เครื่องนั้น อย่าเข้าระบบบนเครื่องสาธารณะ

## แก้ไขภายหลัง
- ตารางซ้อม: `engine.js`
- เกณฑ์วิเคราะห์และข้อเสนอ: `analyze.js`
- หน้าตาและสี: `index.html`
