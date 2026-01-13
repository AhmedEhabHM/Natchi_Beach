import React, { useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";

// ✅ استخدم HTTPS دائمًا في الإنتاج (ونشيل أي سلاش زائد)
const API_BASE = (
  import.meta.env?.VITE_API_BASE || "https://natchibeachbkv1.premiumasp.net"
)
  .replace(/^http:\/\//i, "https://")
  .replace(/\/+$/g, "");

const apiUrl = (p) =>
  `${API_BASE}/api/${String(p || "").replace(/^\/+/, "")}`;

// SAR formatter
const fmtSAR = (n) =>
  new Intl.NumberFormat("EG", { style: "currency", currency: "SAR" }).format(
    Number(n || 0)
  );

// خصم: أحرف وأرقام فقط
const sanitizeDiscount = (s) => String(s || "").replace(/[^0-9A-Za-z]/gi, "");
const isAlnum = (v) => /^[0-9a-z]+$/i.test(String(v || "").trim());

export default function Step2({ step, goBack, goNext, details, setDetails }) {
  if (step !== 1) return null;

  const [code, setCode] = useState(details?.Code || "");
  const [submitting, setSubmitting] = useState(false);

  const originalPrice = useMemo(
    () => Number(details?.originalPrice ?? details?.amount ?? 0),
    [details]
  );
  const payableNow = useMemo(() => Number(details?.amount ?? 0), [details]);

  const shownDiscountPct = useMemo(
    () => Number(details?.discountPercentage ?? 0),
    [details]
  );

  const applyMemberDiscount = async () => {
    const memberId =
      details?.memberId || details?.membershipId || details?.memberShipId;

    if (!memberId) {
      toast.error("أنشئ العضوية أولاً في الخطوة 1 (لا يوجد memberId).");
      return;
    }

    const cleanCode = sanitizeDiscount(code).toUpperCase();
    if (!cleanCode || !isAlnum(cleanCode)) {
      toast.error("أدخل كود خصم صحيح (أحرف وأرقام فقط).");
      return;
    }

    setSubmitting(true);
    try {
      const body = {
        code: cleanCode,
        amount: Number(details?.amount ?? 0),
        memberShipId: Number(memberId),
      };

      const { data: res } = await axios.post(
        apiUrl("MemberShipDiscounts/ApplyMemberDiscount"),
        body,
        {
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        }
      );

      // ✅ أغلب الـ APIs عندك بترجع تحت data.data
      const payload = res?.data?.data ?? res?.data ?? {};
      if (!(payload?.success ?? true)) {
        throw new Error(payload?.message || "فشل تطبيق الخصم");
      }

      const originalAmount = Number(
        payload?.originalAmount ?? originalPrice
      );
      const discountAmount = Number(
        payload?.discountAmount ?? payableNow
      );
      const discountCode = payload?.discountCode || cleanCode;
      const discountPercentage = Number(payload?.discountPercentage ?? 0);

      setDetails((prev) => ({
        ...prev,
        originalPrice: originalAmount, // Original Price
        amount: discountAmount,        // Total بعد الخصم
        Code: discountCode,
        discountPercentage,            // ✅ نخزّنها للعرض
        memberShipId: Number(memberId),
      }));

      toast.success(payload?.message || "تم تطبيق الخصم بنجاح");
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "تعذر تطبيق الخصم";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h5 className="mb-3">Discounts & Summary</h5>

      <div className="border rounded p-3 mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-md-8">
            <label className="form-label">Discount Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) =>
                setCode(sanitizeDiscount(e.target.value).toUpperCase())
              }
              placeholder="Enter discount code"
              className="form-control"
            />
          </div>
          <div className="col-md-4 d-grid">
            <button
              onClick={applyMemberDiscount}
              disabled={submitting || !isAlnum(code)}
              className="btn btn-warning"
            >
              {submitting ? "Applying…" : "Apply"}
            </button>
          </div>
        </div>

        <div className="mt-3">
          <div className="d-flex justify-content-between">
            <span>Original Price:</span>
            <span>{fmtSAR(originalPrice)}</span>
          </div>

          {/* ✅ نظهر النسبة دائمًا (حتى لو 0%) تحت Original Price */}
          <div className="d-flex justify-content-between text-success fw-bold border-top pt-2 mt-2">
            <span>Discount Percentage:</span>
            <span>{Number(shownDiscountPct).toFixed(0)}%</span>
          </div>

          <div className="d-flex justify-content-between fw-bold border-top pt-2 mt-2">
            <span>Discount Price:</span>
            <span>{fmtSAR(payableNow)}</span>
          </div>
               <div className="d-flex justify-content-between fw-bold border-top pt-2 mt-2">
            <span>Total Price:</span>
            <span>{fmtSAR(originalPrice-payableNow)}</span>
          </div>
        </div>
      </div>

      <div className="d-flex justify-content-between">
        <button onClick={goBack} className="btn btn-outline-secondary">
          Back
        </button>
        <button onClick={() => goNext(2)} className="btn btn-primary next-btn">
          Next: Payment
        </button>
      </div>
    </div>
  );
}
