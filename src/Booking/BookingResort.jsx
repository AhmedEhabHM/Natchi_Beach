"use client";
import logo from "../assets/img/logo.png";
import { useState, useEffect, useRef } from "react";
import { Users, Clock, CreditCard, CheckCircle } from "lucide-react";

const trim = (v) => String(v ?? "").trim();
const isKsaPhone = (v) => /^05\d{8}$/.test(trim(v));

// === validation helpers ===
const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());
const isValidIdNumber = (v) => /^\d{10}$/.test(String(v).trim());
const lettersOnly = (s) => String(s || "").replace(/[^\p{L}\s]/gu, "");
const isLettersOnly = (v) => /^[\p{L}\s]+$/u.test(String(v || "").trim());
// discount: letters & numbers only
const sanitizeDiscount = (s) => String(s || "").replace(/[^0-9a-z]/gi, "");
const isAlnum = (v) => /^[0-9a-z]+$/i.test(String(v || "").trim());

// === misc helpers (QR + dates) ===
function normalizeQr(qr) {
  if (!qr) return "";
  const s = String(qr).trim();
  if (s.startsWith("data:image/")) return s;
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  if (s.startsWith("<svg")) return "data:image/svg+xml;utf8," + encodeURIComponent(s);
  return "data:image/png;base64," + s;
}
function sliderDate(state) {
  if (!state) return "";
  if (state.chosenDate) return state.chosenDate;
  if (state.selectedDate) return state.selectedDate;
  if (state.startTime && String(state.startTime).includes("T")) {
    return String(state.startTime).split("T")[0];
  }
  return "";
}
function extractTicketQr(ticket) {
  if (!ticket || typeof ticket !== "object") return "";
  const candidates = [
    ticket.qrCode, ticket.qr, ticket.qrUrl, ticket.qr_url,
    ticket.qrCodeUrl, ticket.qrCodeURL, ticket.qrCodeImage, ticket.qr_image,
    ticket.qrPath, ticket.qr_path,
  ].filter(Boolean);
  let raw = candidates.length ? String(candidates[0]) : "";
  raw = raw.replace(/^~\//, "/").replace(/\\/g, "/");
  return raw;
}
function buildQrSrc(ticket) {
  const raw = extractTicketQr(ticket);
  if (!raw) return "";
  const s = raw.trim();
  if (s.startsWith("data:image/")) return s;
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  if (s.startsWith("<svg")) return "data:image/svg+xml;utf8," + encodeURIComponent(s);
  if (/base64,/i.test(s)) return s;
  if (/^[A-Za-z0-9+/=]+$/.test(s) && s.length > 300) return "data:image/png;base64," + s;
  if (/\.(png|jpg|jpeg|gif|svg)$/i.test(s) || /Uploads/i.test(s)) return (s.startsWith("/") ? "" : "/") + s;
  return s;
}

// === API url ===
const API_BASE = import.meta.env?.VITE_API_BASE || "http://natchibeachbkv1.premiumasp.net";
const API_BASE_ABS = "http://natchibeachbkv1.premiumasp.net";
function apiUrl(path) {
  const clean = String(path || "").replace(/^\/+/, "");
  return import.meta.env.DEV ? `/api/${clean}` : `${API_BASE_ABS}/api/${clean}`;
}
async function readError(res) {
  try { return await res.json(); } catch {}
  try { return await res.text(); } catch {}
  return "Unknown error";
}
const fmtSAR = (n) => new Intl.NumberFormat("EG", { style: "currency", currency: "SAR" }).format(Number(n || 0));

const services = [
  { id: "ladies",  name: "Ladies' Ticket Booking",  duration: "1 day" },
  { id: "mens",    name: "Men's Ticket Booking",     duration: "1 day" },
  { id: "couples", name: "Couples Ticket Booking",   duration: "1 day" },
];

function getMonthsAndDays(startDate, monthsCount = 120) {
  const monthsArr = [];
  let date = new Date(startDate);
  for (let m = 0; m < monthsCount; m++) {
    const year = date.getFullYear(), month = date.getMonth(), days = [];
    const d = new Date(year, month, 1);
    while (d.getMonth() === month) {
      if (d >= new Date().setHours(0, 0, 0, 0)) days.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    const currentYear = new Date().getFullYear();
    monthsArr.push({
      month: year !== currentYear
        ? date.toLocaleString("default", { month: "long", year: "numeric" })
        : date.toLocaleString("default", { month: "long" }),
      monthShort: year !== currentYear
        ? date.toLocaleString("default", { month: "short" }) + ` ${year}`
        : date.toLocaleString("default", { month: "short" }),
      days,
    });
    date = new Date(year, month + 1, 1);
  }
  return monthsArr;
}
const generateTimeOptions = () => {
  const times = [];
  for (let hour = 8; hour <= 18; hour++) {
    const time12 = hour <= 12 ? `${hour}:00 AM` : `${hour - 12}:00 PM`;
    const time24 = `${hour.toString().padStart(2, "0")}:00`;
    times.push({ label: time12, value: time24 });
  }
  return times;
};

export default function BookingResort() {
  const [currentStep, setCurrentStep] = useState(0);
  const [banner, setBanner] = useState(null);
  const [isDateLoading, setIsDateLoading] = useState(false);
  const [selectedDateSlot, setSelectedDateSlot] = useState("");
  const [currentPage, setCurrentPage] = useState(0);
  const [visibleMonths] = useState(120);
  const today = new Date().toISOString().split("T")[0];

  const [bookingData, setBookingData] = useState({
    service: "", persons: 1, date: new Date(),
    startTime: "08:00", endTime: "18:00",
    chosenDate: "", timeSlot: "",
    fullName: "", phone: "", email: "",
    idNumber: "",
    discountCode: "", paymentAmount: 0,
    // ✅ نسبة الخصم (جديدة)
    discountPercentage: 0,
    order: { id: null, totalAmount: 0, status: null },
    payment: { url: null, status: null },
    ticket: { ticketNumber: "", memberName: "", idNumber: "", bookingDay: "", time: "", expiryBooking: "", productName: "", qrCode: "" },
  });
  const orderIdRef = useRef(null);

  // === API calls ===
  async function createOrder() {
    try {
      const requestBody = {
        email: bookingData.email,
        billingFUllName: bookingData.fullName,
        idNumber: bookingData.idNumber,
        phone: bookingData.phone,
        orderItems: [{
          serviceCategory:
            bookingData.service === "ladies"  ? 0 :
            bookingData.service === "mens"    ? 1 :
            bookingData.service === "couples" ? 2 : 2,
          bookingDate: `${bookingData.chosenDate}T10:00:00Z`,
          personNumber: Number(bookingData.persons || 1),
        }],
      };
      const res = await fetch(apiUrl("Orders"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestBody) });
      if (!res.ok) { setBanner({ type: "warning", message: "Failed to create order." }); return false; }
      const orderData = await res.json();
      orderIdRef.current = orderData?.data?.id ?? null;
      setBookingData((p) => ({
        ...p,
        order: { id: orderData.data.id, totalAmount: orderData.data.totalAmount, status: orderData.data.status },
        paymentAmount: orderData.data.totalAmount,
      }));
      return true;
    } catch { setBanner({ type: "warning", message: "Failed to create order." }); return false; }
  }

  async function applyDiscount() {
    try {
      const orderId = orderIdRef.current || bookingData?.order?.id;
      if (!orderId) { setBanner({ type: "warning", message: "Create the order first, then apply the discount." }); return { success: false }; }

      const code = sanitizeDiscount(bookingData.discountCode).toUpperCase();
      if (!code) { setBanner({ type: "warning", message: "Enter discount code first." }); return { success: false }; }

      const amountBefore = Number(bookingData?.order?.totalAmount ?? 0);
      const res = await fetch(apiUrl("OrderDiscounts/ApplyOrderDiscount"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json, text/plain, */*" },
        body: JSON.stringify({ code, amount: amountBefore, orderId }),
      });
      if (!res.ok) { setBanner({ type: "warning", message: "Failed to apply discount" }); return { success: false }; }

      const result = await res.json();
      // ✅ نقرأ من data.data ثم data ثم الجسم
      const payload = result?.data?.data ?? result?.data ?? result;
      if (!payload?.success && payload?.success !== undefined) {
        setBanner({ type: "warning", message: payload?.message || "Failed to apply discount" });
        return { success: false };
      }

      const originalAmount = Number(payload?.originalAmount ?? amountBefore);
      const discountAmount = Number(payload?.discountAmount ?? originalAmount);
      // ✅ نسبة الخصم الجديدة
      const discountPercentage = Number(payload?.discountPercentage ?? 0);

      setBookingData((prev) => ({
        ...prev,
        order: { ...(prev.order || {}), totalAmount: originalAmount }, // Original Price
        paymentAmount: discountAmount,                                  // Total Price (payable now)
        discountCode: code,
        discountPercentage,                                             // ✅ تخزينها للعرض
      }));
      setBanner({ type: "success", message: payload?.message || "Discount applied" });
      return { success: true };
    } catch {
      setBanner({ type: "warning", message: "Failed to apply discount" });
      return { success: false };
    }
  }

  async function initiatePayment() {
    try {
      const res = await fetch(apiUrl("Transactions/Orderinitiate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: (orderIdRef.current || bookingData?.order?.id),
          amount: bookingData.paymentAmount,
          callbackUrl: window.location.origin + "/api/payment-callback",
          returnUrl: window.location.origin + "/booking/return",
        }),
      });
      if (!res.ok) { setBanner({ type: "warning", message: "Payment initiation failed" }); return null; }
      const data = await res.json();
      const url = data.paymentUrl || data.data?.paymentUrl || data.url || null;
      if (url) setBookingData((p) => ({ ...p, payment: { url, status: data.status || 0 } }));
      return url;
    } catch { setBanner({ type: "warning", message: "Payment initiation failed" }); return null; }
  }

  async function checkPaymentStatus() {
    try {
      const res = await fetch(apiUrl(`Transactions/order/${orderIdRef.current || bookingData.order.id}`));
      if (!res.ok) return null;
      const result = await res.json();
      if (result.data && result.data.length > 0) {
        const latest = result.data[0];
        setBookingData((p) => ({ ...p, payment: { ...p.payment, status: latest.status } }));
        if (latest.status === 1) await generateTicket();
        return latest.status;
      }
      return null;
    } catch { return null; }
  }

  async function generateTicket() {
    try {
      const res = await fetch(apiUrl(`Tickets/generate/${orderIdRef.current || bookingData.order.id}`), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: bookingData.email, deliveryMethod: 0 }),
      });
      if (!res.ok) { alert("Failed to generate ticket."); return; }
      const result = await res.json();
      const tickets = result.data || result;
      if (!Array.isArray(tickets) || tickets.length === 0) return;
      const t = tickets[0];
      setBookingData((p) => ({
        ...p,
        ticket: {
          ticketNumber: t.ticketNumber || "",
          memberName: t.memberName || p.fullName,
          idNumber: t.membershipNumber || p.idNumber,
          bookingDay: t.purchaseDate ? t.purchaseDate.split("T")[0] : p.chosenDate,
          time: `${p.startTime} - ${p.endTime}`,
          expiryBooking: t.expiryDate ? t.expiryDate.split("T")[0] : "",
          productName: t.productName || services.find((s) => s.id === p.service)?.name,
          qrCode: buildQrSrc(t),
        },
      }));
      setBookingData((prev) => ({
        ...prev,
        ticket: {
          ...prev.ticket,
          bookingDay: sliderDate(prev) || prev.ticket.bookingDay,
          expiryBooking: sliderDate(prev) || prev.ticket.expiryBooking,
          qrCode: normalizeQr(extractTicketQr(prev.ticket) || prev?.qrCode || ""),
        },
      }));
      setCurrentStep(4);
    } catch { alert("Failed to generate ticket."); }
  }

  async function addToGoogleWallet() {
    try {
      const res = await fetch(apiUrl("Tickets/add-to-google-wallet"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketNumber: bookingData.ticket.ticketNumber,
          eventName: bookingData.ticket.productName || services.find((s) => s.id === bookingData.service)?.name,
          eventLocation: "Natchi Beach Resort",
          eventDate: `${bookingData.chosenDate}T${bookingData.startTime}:00.000Z`,
        }),
      });
      if (!res.ok) { setBanner({ type: "warning", message: "Failed to add to Google Wallet." }); return; }
      const result = await res.json();
      if (result.success && result.passUrl) window.open(result.passUrl, "_blank");
      else setBanner({ type: "warning", message: result.message || "Failed to add to Google Wallet" });
    } catch { setBanner({ type: "warning", message: "Failed to add to Google Wallet." }); }
  }

  // === steps + effects ===
  const steps = [
    { id: 0, title: "Service", icon: Users },
    { id: 1, title: "Time", icon: Clock },
    { id: 2, title: "Details", icon: Users },
    { id: 3, title: "Payment", icon: CreditCard },
    { id: 4, title: "Done", icon: CheckCircle },
  ];
  useEffect(() => {
    if (currentStep === 1 && bookingData.chosenDate) {
      setIsDateLoading(true);
      const t = setTimeout(() => { setIsDateLoading(false); setCurrentStep(2); }, 1200);
      return () => clearTimeout(t);
    }
  }, [bookingData.chosenDate, currentStep]);

  function getGridConfig() {
    if (typeof window === "undefined") return { rows: 9, cols: 6 };
    if (window.innerWidth >= 1400) return { rows: 9, cols: 9 };
    if (window.innerWidth >= 1200) return { rows: 9, cols: 7 };
    if (window.innerWidth >= 768) return { rows: 9, cols: 5 };
    if (window.innerWidth >= 576) return { rows: 9, cols: 3 };
    return { rows: 9, cols: 2 };
  }
  const [gridConfig, setGridConfig] = useState(getGridConfig());
  useEffect(() => {
    const onResize = () => setGridConfig(getGridConfig());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const nextStep = () => {
    if (currentStep < steps.length - 1 && isStepValid()) {
      if (currentStep === 2) {
        createOrder().then((ok) => ok
          ? setCurrentStep((s) => s + 1)
          : setBanner({ type: "warning", message: "Failed to create order. Please try again." })
        );
      } else setCurrentStep((s) => s + 1);
    }
  };
  const prevStep = () => { if (currentStep > 0) setCurrentStep((s) => s - 1); };
  const backToTime = () => { setCurrentStep(1); setBookingData((p) => ({ ...p, chosenDate: "", timeSlot: "" })); };

  function isStepValid() {
    switch (currentStep) {
      case 0:
        return bookingData.service && bookingData.persons > 0 && bookingData.date &&
               bookingData.startTime && bookingData.endTime && bookingData.startTime < bookingData.endTime;
      case 1:
        return Boolean(bookingData.chosenDate);
      case 2:
        return isLettersOnly(bookingData.fullName) && isValidEmail(bookingData.email) &&
               isKsaPhone(bookingData.phone) && isValidIdNumber(bookingData.idNumber);
      case 3:
        return Boolean(bookingData.order.id && bookingData.paymentAmount > 0);
      default:
        return true;
    }
  }

  // === UI sections ===
  function renderServiceSelection() {
    const monthsArr = getMonthsAndDays(bookingData.date || new Date(), visibleMonths);
    const todayIso = today;
    return (
      <div className="container-fluid">
        <div className="row justify-content-center">
          <div className="col-12 col-lg-8">
            <div className="card border shadow-sm">
              <div className="card-body p-4">
                <h2 className="h4 fw-bold text-center mb-4">Please select service:</h2>

                <div className="row g-3 mb-4">
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-medium text-warning">Service</label>
                    <select
                      value={bookingData.service}
                      onChange={(e) => setBookingData({ ...bookingData, service: e.target.value })}
                      className="form-select form-select-sm"
                    >
                      <option value="">Select service</option>
                      {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.duration})</option>)}
                    </select>
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-medium text-warning">Persons</label>
                    <select
                      value={bookingData.persons.toString()}
                      onChange={(e) => setBookingData({ ...bookingData, persons: parseInt(e.target.value, 10) })}
                      className="form-select form-select-sm"
                    >
                      {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>

                <div className="border-top pt-4">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <input
                      type="date"
                      value={bookingData.date ? bookingData.date.toISOString().split("T")[0] : ""}
                      onChange={(e) => setBookingData({ ...bookingData, date: new Date(e.target.value) })}
                      min={todayIso}
                      className="form-control form-control-sm flex-grow-1"
                    />
                    <div className="flex-grow-1" style={{ minWidth: "140px" }}>
                      <select value={bookingData.startTime} onChange={(e) => setBookingData({ ...bookingData, startTime: e.target.value })} className="form-select form-select-sm">
                        {generateTimeOptions().map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    <div className="flex-grow-1" style={{ minWidth: "140px" }}>
                      <select value={bookingData.endTime} onChange={(e) => setBookingData({ ...bookingData, endTime: e.target.value })} className="form-select form-select-sm">
                        {generateTimeOptions().map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-end mt-4">
                  <button onClick={nextStep} disabled={!isStepValid()} className="btn btn-warning btn-sm px-4">
                    {!isStepValid() ? "Please complete all fields" : "NEXT"}
                  </button>
                </div>

              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderDateTimeSelection() {
    const monthsArr = getMonthsAndDays(new Date(), visibleMonths);
    const { cols, rows } = gridConfig;
    const itemsPerPage = cols * rows;

    const allItems = [];
    monthsArr.forEach((m) => {
      allItems.push({ type: "month", label: m.monthShort });
      m.days.forEach((d) => allItems.push({ type: "day", date: d }));
    });

    const pageItems = allItems.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage);
    const gridRows = Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
    pageItems.forEach((item, idx) => {
      const colIndex = Math.floor(idx / rows);
      const rowIndex = idx % rows;
      if (colIndex < cols && rowIndex < rows) gridRows[rowIndex][colIndex] = item;
    });

    return (
      <div className="container-fluid">
        <div className="row justify-content-center">
          <div className="col-12">
            <div className="card border shadow-sm">
              <div className="card-body p-4">
                <div className="mb-4">
                  <h2 className="h5 fw-semibold mb-2">
                    Below you can find a list of available time slots for{" "}
                    <span className="text-warning">{services.find((s) => s.id === bookingData.service)?.name}</span>{" "}
                    by <span className="text-warning">natchibeach</span>.
                  </h2>
                  <p className="small text-muted">Click on a time slot to proceed with booking.</p>
                </div>

                {isDateLoading ? (
                  <div className="d-flex justify-content-center align-items-center py-5">
                    <div className="spinner-border text-warning" role="status"><span className="visually-hidden">Loading...</span></div>
                  </div>
                ) : (
                  <>
                    <div className="booking-date-grid mb-4">
                      {gridRows.map((row, r) => (
                        <div key={r} className="d-flex gap-2 mb-2">
                          {row.map((item, c) => {
                            if (!item) return <div key={c} className="flex-fill" />;
                            if (item.type === "month")
                              return (
                                <div key={`m-${r}-${c}`} className="flex-fill">
                                  <div className="bg-light text-warning fw-semibold rounded-3 text-center small d-flex align-items-center justify-content-center" style={{ height: "3.3rem" }}>{item.label}</div>
                                </div>
                              );
                            const dstr = item.date.toISOString().split("T")[0];
                            const active = bookingData.chosenDate === dstr;
                            return (
                              <div key={item.date.toISOString()} className="flex-fill">
                                <button
                                  className={`btn btn-outline-secondary w-100 small d-flex flex-column align-items-center justify-content-center ${active ? "border-warning border-2" : ""}`}
                                  style={{ height: "3.3rem", transition: "all 0.2s ease" }}
                                  onClick={() => handleDateSelection(dstr)}
                                  disabled={isDateLoading}
                                >
                                  {isDateLoading && selectedDateSlot === dstr ? (
                                    <div className="spinner-border spinner-border-sm text-warning" role="status"><span className="visually-hidden">Loading...</span></div>
                                  ) : (
                                    <>
                                      <span className="fw-medium small">{item.date.toLocaleDateString("en-US", { weekday: "short" })}</span>
                                      <span className="small text-muted">{item.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>

                    <div className="d-flex justify-content-between align-items-center">
                      <button onClick={prevStep} className="btn btn-warning btn-sm px-4">BACK</button>
                      <div className="d-flex align-items-center gap-2">
                        <button onClick={() => setCurrentPage((p) => Math.max(0, p - 1))} disabled={currentPage === 0} className="btn btn-warning btn-sm" style={{ width: "2.5rem" }}>&lt;</button>
                        <button onClick={() => setCurrentPage((p) => p + 1)} className="btn btn-warning btn-sm" style={{ width: "2.5rem" }}>&gt;</button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function handleDateSelection(dateStr) {
    setSelectedDateSlot(dateStr);
    setIsDateLoading(true);
    setTimeout(() => {
      setBookingData((p) => ({ ...p, chosenDate: dateStr, timeSlot: "10:00 AM" }));
      setIsDateLoading(false);
    }, 1500);
  }

  function renderUserDetails() {
    return (
      <div className="container-fluid">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-6">
            <div className="card border shadow-sm">
              <div className="card-body p-4">
                <h2 className="h5 fw-semibold mb-1">
                  You selected a booking for{" "}
                  <span className="text-warning">{services.find((s) => s.id === bookingData.service)?.name}</span>
                </h2>
                <p className="small text-muted mb-4">Please provide your details to proceed.</p>

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small text-warning fw-medium">Full name</label>
                    <input
                      value={bookingData.fullName}
                      onChange={(e) => setBookingData({ ...bookingData, fullName: lettersOnly(e.target.value) })}
                      className={`form-control form-control-sm${bookingData.fullName && !isLettersOnly(bookingData.fullName) ? " is-invalid" : ""}`}
                    />
                    {bookingData.fullName && !isLettersOnly(bookingData.fullName) && <div className="invalid-feedback d-block">Full name must contain letters only.</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small text-warning fw-medium">Email</label>
                    <input
                      type="email"
                      value={bookingData.email}
                      onChange={(e) => setBookingData({ ...bookingData, email: e.target.value })}
                      className={`form-control form-control-sm${bookingData.email && !isValidEmail(bookingData.email) ? " is-invalid" : ""}`}
                    />
                    {bookingData.email && !isValidEmail(bookingData.email) && <div className="invalid-feedback d-block">Email must include “@” and a dot after it.</div>}
                  </div>
                </div>

                <div className="row g-3 mt-1">
                  <div className="col-md-6">
                    <label className="form-label small text-warning fw-medium">ID Number</label>
                    <input
                      inputMode="numeric"
                      pattern="^\d{10}$"
                      value={bookingData.idNumber}
                      onChange={(e) => setBookingData({ ...bookingData, idNumber: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                      className={`form-control form-control-sm${bookingData.idNumber && !isValidIdNumber(bookingData.idNumber) ? " is-invalid" : ""}`}
                    />
                    {bookingData.idNumber && !isValidIdNumber(bookingData.idNumber) && <div className="invalid-feedback d-block">ID number must be exactly 10 digits.</div>}
                  </div>
                </div>

                <div className="mt-3">
                  <label className="form-label small text-warning fw-medium">Phone</label>
                  <div className="input-group input-group-sm">
                    <span className="input-group-text bg-light">🇸🇦</span>
                    <input
                      type="tel"
                      value={bookingData.phone}
                      onChange={(e) => setBookingData({ ...bookingData, phone: e.target.value })}
                      placeholder="05XXXXXXXX"
                      pattern="^05\\d{8}$"
                      className={`form-control${bookingData.phone && !isKsaPhone(bookingData.phone) ? " is-invalid" : ""}`}
                    />
                  </div>
                  {bookingData.phone && !isKsaPhone(bookingData.phone) && <div className="invalid-feedback d-block">Phone must be 05XXXXXXXX.</div>}
                </div>

                <div className="d-flex justify-content-between mt-4">
                  <button onClick={backToTime} className="btn btn-outline-warning btn-sm px-4">BACK</button>
                  <button onClick={nextStep} disabled={!isStepValid()} className="btn btn-warning btn-sm px-4">NEXT</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderPayment() {
    return (
      <div className="container-fluid">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-6">
            <div className="card border shadow-sm">
              <div className="card-body p-4">
                <h2 className="h5 fw-semibold mb-4">Payment options</h2>

                <div className="border rounded p-3 mb-4">
                  <h6 className="fw-semibold mb-3">Discount Code</h6>
                  <div className="row g-2">
                    <div className="col-12">
                      <input
                        type="text"
                        placeholder="Enter discount code"
                        value={bookingData.discountCode}
                        onChange={(e) => setBookingData({ ...bookingData, discountCode: sanitizeDiscount(e.target.value).toUpperCase() })}
                        className="form-control form-control-sm"
                      />
                    </div>
                  </div>
                  <div className="mt-2">
                    <button
                      onClick={() => applyDiscount()}
                      disabled={!bookingData.order.totalAmount || !isAlnum(bookingData.discountCode)}
                      className="btn btn-outline-warning btn-sm"
                    >
                      Apply Discount
                    </button>
                  </div>

                  <div className="mt-3">
                    <div className="d-flex justify-content-between">
                      <span>Original Price:</span>
                      <span>{fmtSAR(bookingData.order.totalAmount)}</span>
                    </div>

                    {/* ✅ سطر نسبة الخصم (ثابت حتى لو 0%) */}
                    <div className="d-flex justify-content-between">
                      <span>Discount Percentage:</span>
                      <span>{Number(bookingData.discountPercentage || 0).toFixed(0)}%</span>
                    </div>

                    <div className="d-flex justify-content-between fw-bold border-top pt-2 mt-2">
                      <span>discount Price:</span>
                      <span>{fmtSAR(bookingData.paymentAmount)}</span>
                    </div>
                      <div className="d-flex justify-content-between fw-bold border-top pt-2 mt-2">
                      <span>total Price:</span>
                      <span>{fmtSAR(bookingData.order.totalAmount-bookingData.paymentAmount)}</span>
                    </div>
                  </div>
                </div>
                

                <div className="border rounded p-3 mb-4">
                  <h6 className="fw-semibold mb-3">Payment Actions</h6>
                  <div className="d-grid gap-2">
                    <button
                      onClick={async () => {
                        const url = await initiatePayment();
                        if (url) window.open(url, "_blank");
                        else setBanner({ type: "warning", message: "Failed to initiate payment" });
                      }}
                      disabled={!bookingData.order.id || bookingData.paymentAmount <= 0}
                      className="btn btn-warning btn-sm"
                    >
                      Pay Now
                    </button>

                    <button
                      onClick={async () => {
                        const status = await checkPaymentStatus();
                        if (status === 0) setBanner({ type: "warning", message: "Payment is still pending" });
                        else if (status === 2) setBanner({ type: "warning", message: "Payment failed. Please try again." });
                        else if (status === 1) setBanner({ type: "warning", message: "Payment successful! Generating ticket..." });
                      }}
                      disabled={!bookingData.order.id}
                      className="btn btn-outline-warning btn-sm"
                    >
                      Check Payment Status
                    </button>
                  </div>

                  {bookingData.payment.status !== null && (
                    <div className={`mt-2 p-2 rounded ${
                      bookingData.payment.status === 0 ? "bg-warning bg-opacity-10 text-white"
                      : bookingData.payment.status === 1 ? "bg-success bg-opacity-10 text-white"
                      : "bg-danger bg-opacity-10 text-white"
                    }`}>
                      <small>
                        {bookingData.payment.status === 0 ? "⏳ Payment Pending"
                          : bookingData.payment.status === 1 ? "✅ Payment Success"
                          : "❌ Payment Failed"}
                      </small>
                    </div>
                  )}
                </div>

                <div className="d-flex justify-content-between mt-4">
                  <button onClick={() => setCurrentStep(2)} className="btn btn-outline-warning btn-sm px-4">BACK TO DETAILS</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderTicket() {
    return (
      <div className="container-fluid">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-6">
            <div className="card border shadow-sm">
              <div className="card-body p-0">
                <div className="d-flex align-items-center justify-content-center py-3 pt-5">
                  <img src={logo} alt="Natchi Beach" height="20" width={250} className="mb-2" />
                </div>
                <div className="p-4">
                  <div className="row g-3 mb-4">
                    <div className="col-6"><div className="small text-muted">Member name</div><div className="fw-semibold">{bookingData.ticket.memberName || bookingData.fullName}</div></div>
                    <div className="col-6"><div className="small text-muted">ID number</div><div className="fw-semibold">{bookingData.ticket.idNumber || bookingData.idNumber}</div></div>
                    <div className="col-6"><div className="small text-muted">Booking day</div><div className="fw-semibold">{bookingData.ticket.bookingDay || bookingData.chosenDate}</div></div>
                    <div className="col-6"><div className="small text-muted">Time</div><div className="fw-semibold">{bookingData.ticket.time || `${bookingData.startTime} - ${bookingData.endTime}`}</div></div>
                    <div className="col-6"><div className="small text-muted">Expiry Booking</div><div className="fw-semibold">{bookingData.ticket.expiryBooking}</div></div>
                    <div className="col-6"><div className="small text-muted">Product Name</div><div className="fw-semibold">{bookingData.ticket.productName || services.find((s) => s.id === bookingData.service)?.name}</div></div>
                  </div>
                  {bookingData.ticket.qrCode && (
                    <div className="text-center mb-4">
                      <img src={bookingData.ticket.qrCode || "/placeholder.svg"} alt="QR Code" className="img-fluid" style={{ maxWidth: "200px" }} />
                    </div>
                  )}
                  <div className="d-grid gap-2">
                    <button className="btn btn-dark btn-sm">📱 Add to Apple Wallet</button>
                    <button onClick={addToGoogleWallet} disabled={!bookingData.ticket.ticketNumber} className="btn btn-success btn-sm">📱 Add to Google Pay</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === root render ===
  return (
    <div className="min-vh-100 bg-light py-4">
      <div className="container-fluid" style={{ maxWidth: "1200px" }}>
        <div className="step-indicator d-flex justify-content-center align-items-center mb-4 px-3">
          {steps.map((s, i) => {
            const Icon = s.icon;
            const active = i <= currentStep;
            return (
              <div key={s.id} className="d-flex align-items-center">
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle border-2"
                  style={{
                    minWidth: "3rem", minHeight: "3rem", width: "3rem", height: "3rem",
                    backgroundColor: active ? "#ffc107" : "white",
                    borderColor: active ? "#ffc107" : "#dee2e6",
                    color: active ? "white" : "#6c757d",
                  }}
                >
                  <Icon size={20} />
                </div>
                <span className="ms-2 fw-medium d-none d-md-block" style={{ fontSize: "0.9rem", color: active ? "#ffc107" : "#6c757d" }}>{s.title}</span>
                {i < steps.length - 1 && <div className="mx-3" style={{ width: "2rem", height: "0.125rem", backgroundColor: i < currentStep ? "#ffc107" : "#dee2e6" }} />}
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          {currentStep === 0 && renderServiceSelection()}
          {currentStep === 1 && renderDateTimeSelection()}
          {currentStep === 2 && renderUserDetails()}
          {currentStep === 3 && renderPayment()}
          {currentStep === 4 && renderTicket()}
        </div>
      </div>
    </div>
  );
}
