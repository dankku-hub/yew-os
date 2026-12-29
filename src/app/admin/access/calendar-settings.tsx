import Link from "next/link";
import {
  CalendarConnectionError, calendarAccessToken, calendarOAuthConfigured, listWritableCalendars,
  loadCalendarCredentials, type CalendarCredentials,
} from "@/features/workspace/calendar-connection";
import { connectCalendar, selectCalendar } from "./calendar-actions";

const messages: Record<string, string> = {
  setup: "ตั้งค่า Google Calendar บนเซิร์ฟเวอร์ก่อนเชื่อมบัญชี",
  owner: "เฉพาะ Admin ที่เชื่อมบัญชี Google Calendar เท่านั้นที่เปลี่ยนการเชื่อมต่อหรือปลายทางได้",
  account: "เลือกบัญชี Google เดียวกับที่ใช้เข้า YEW OS",
  authorization: "เชื่อม Google Calendar อีกครั้งและอนุญาตสิทธิ์ที่ระบบขอ",
  selection: "บันทึกปลายทางไม่ได้ ตรวจว่าบัญชีที่เชื่อมยังแก้ไขปฏิทินนี้ได้",
  legacy: "บัญชีที่เชื่อมต้องแก้ไขปฏิทินเดิมได้ก่อน เพื่อให้ระบบติดตามรายการเดิม",
  saved: "บันทึกปฏิทินกลางแล้ว งานที่เข้าเงื่อนไขรอซิงก์",
};

async function CalendarPicker({ connection }: { connection: CalendarCredentials }) {
  let calendars;
  try {
    calendars = await listWritableCalendars(await calendarAccessToken(connection));
  } catch (error) {
    return <p role="alert">{error instanceof CalendarConnectionError
      ? "เชื่อมบัญชีอีกครั้งเพื่อโหลดรายการปฏิทิน"
      : "โหลดรายการปฏิทินไม่ได้ ลองเปิดตัวเลือกอีกครั้ง"}</p>;
  }
  if (!calendars.length) return <p>บัญชีนี้ยังไม่มีปฏิทินที่แก้ไขได้</p>;
  return <form action={selectCalendar} className="toolbar-left">
    <label>ปฏิทินกลาง{" "}
      <select className="select" name="calendarId" defaultValue={connection.calendar_id ?? ""} required>
        <option value="" disabled>เลือกปฏิทิน</option>
        {calendars.map(({ id, name, primary }) =>
          <option key={id} value={id}>{name}{primary ? " · ปฏิทินหลัก" : ""}</option>)}
      </select>
    </label>
    <button className="btn btn-primary">ยืนยันปฏิทินกลาง</button>
  </form>;
}

export async function CalendarSettings({ adminId, status }: { adminId: string; status?: string }) {
  if (!calendarOAuthConfigured()) return <p>{messages.setup}</p>;
  const connection = await loadCalendarCredentials().catch(() => undefined);
  if (connection === undefined) return <p role="alert">โหลดการตั้งค่า Google Calendar ไม่ได้</p>;
  const canManage = !connection || connection.admin_id === adminId;
  return <>
    {status && Object.hasOwn(messages, status) && <p role={status === "saved" ? "status" : "alert"}>{messages[status]}</p>}
    {!process.env.CALENDAR_WORKER_SECRET && <p role="alert">คิวยังรอการตั้งค่าเซิร์ฟเวอร์สำหรับซิงก์อัตโนมัติ</p>}
    {connection && <p>บัญชีที่เชื่อม {connection.google_email} · ปฏิทินกลาง {connection.calendar_name ?? "ยังไม่ได้เลือก"}</p>}
    {connection?.connection_error && <p role="alert">{connection.connection_error === "permissions"
      ? "บัญชีที่เชื่อมแก้ปฏิทินปลายทางไม่ได้ ให้ตรวจสิทธิ์ใน Google Calendar แล้วเชื่อมบัญชีอีกครั้งหรือเลือกปฏิทินอื่น"
      : "เชื่อมบัญชีอีกครั้ง งานจะรอในคิวจนกว่าการเชื่อมต่อจะพร้อม"}</p>}
    {canManage && <div className="toolbar-left">
      <form action={connectCalendar}>
        <button className="btn">{connection ? "เชื่อมบัญชีอีกครั้ง" : "เชื่อม Google Calendar"}</button>
      </form>
      {connection && <Link href="/admin/access?calendar=choose#google-calendar" className="btn" prefetch={false}>
        {connection.calendar_id ? "เปลี่ยนปฏิทินกลาง" : "เลือกปฏิทินกลาง"}
      </Link>}
    </div>}
    {connection && canManage && status === "choose" && <CalendarPicker connection={connection} />}
  </>;
}
