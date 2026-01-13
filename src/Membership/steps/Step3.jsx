import React, { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";

/** Step3 – Payment (MembershipInitiate)
 * يطلق عملية الدفع بـ { membershipId, amount } فقط
 * يخزن { transactionId, paymentUrl } في details
 * يفحص حالة الدفع (0=pending, 1=success, 2=rejected)
 */

// في الديف استخدم بروكسي /api ، في البروودكشن HTTPS مباشر
const isLocalhost =
  typeof window !== "undefined" && /^http:\/\/localhost(:\d+)?$/i.test(window.location.origin);
const apiUrl = (p) =>
  (isLocalhost
    ? `/api/${String(p).replace(/^\/+/, "")}`
    : `https://natchibeachbkv1.premiumasp.net/api/${String(p).replace(/^\/+/, "")}`);

// helper
const pickData = (res) => res?.data?.data ?? res?.data ?? res;

export default function Step3({
  step,
  goBack,
  goNext,
  setStep,
  details,
  setDetails,
}) {
  const [checking, setChecking] = useState(false);
  const [initiating, setInitiating] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);

  if (step !== 2) return null;

  // مهم: لازم الـ id الحقيقي اللي اتخزن في Step1
  const membershipId = Number(details?.memberId || details?.memberShipId || 0);
  const amount = Number(details?.amount || 0);

  const safeSetDetails = (updater) => typeof setDetails === "function" && setDetails(updater);

  /* ------------ INITIATE PAYMENT ------------- */
  const INIT_ENDPOINTS = [
    "Transactions/MembershipInitiate",   // المسار اللي أكدته
    "Transactions/InitiateMemberShip",   // بدائل شائعة لو السيرفر مسميها كده
    "Transactions/MemberShip/Initiate",
    "Transactions/Membership/Initiate",
    "Transactions/Initiate",
  ];

  const initiatePayment = async () => {
    const body = { membershipId, amount, callbackUrl: `${window.location.origin}/api/payments/callback`, returnUrl: `${window.location.origin}/membership/return` };
    let lastErr;
    for (const path of INIT_ENDPOINTS) {
      try {
        const res = await axios.post(apiUrl(path), body, {
          headers: { "Content-Type": "application/json", Accept: "application/json" },
        });
        const d = pickData(res);
        const transactionId = d?.id ?? d?.data?.id;
        const paymentUrl = d?.paymentUrl ?? d?.data?.paymentUrl ?? d?.url;
        if (transactionId && paymentUrl) return { transactionId, paymentUrl };
        // لو رجّع 200 بدون القيم المطلوبة جرّب اللي بعده
      } catch (e) {
        const sc = e?.response?.status;
        const rdata = e?.response?.data;
        const rmsg = (typeof rdata === "string" ? rdata : (rdata?.message || rdata?.title || JSON.stringify(rdata))) || "";
        // حالة مخصصة: العضوية مدفوعة بالفعل
        if (String(rmsg).toLowerCase().includes("membership is not in pending status")) {
          safeSetDetails((prev) => ({ ...(prev || {}), paymentStatus: 1, paymentNote: rmsg }));
          setStatusBanner({ variant: "success", message: "الدفع مُسجّل بالفعل: العضوية مدفوعة." });
          typeof goNext === "function" && goNext();
          return { transactionId: null, paymentUrl: null };
        }
        // لو 400/404/405 جرّب اللي بعده؛ غير كده اطلع بالخطأ
        if (![400, 404, 405].includes(sc)) throw e;
        lastErr = e;
      }
    }
    throw lastErr || new Error("No valid Transactions initiate endpoint matched.");
  };

  /* ------------ CHECK PAYMENT STATUS ------------- */
  const checkPayment = async (txId) => {
    const paths = [
      `Transactions/${txId}`,
      `Transactions/MemberShip/${txId}`,
      `Transactions/membership/${txId}`,
    ];
    let lastErr;
    for (const p of paths) {
      try {
        const res = await axios.get(apiUrl(p));
        const d = pickData(res);
        const st = d?.status ?? d?.data?.status ?? d?.Status;
        if (typeof st === "number") return st; // 0|1|2
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("Could not fetch payment status.");
  };

  const handlePayNow = async () => {
    if (!membershipId) return toast.error("MemberId مفقود: خلّص خطوة 1 أولًا.");
    if (!(amount > 0)) return toast.error("Amount غير صالح.");

    try {
      setInitiating(true);
      setStatusBanner(null);
      const { transactionId, paymentUrl } = await initiatePayment();

      safeSetDetails((prev) => ({ ...prev, transactionId, paymentUrl }));
      if (paymentUrl) {
        window.open(paymentUrl, "_blank", "noopener,noreferrer");
        toast.success("Payment page opened.");
      } else if (transactionId) {
        // لو السيرفر رجّع ID بدون URL، هنفحص الحالة
        const st = await checkPayment(transactionId); // 0=pending,1=success,2=rejected
        if (st === 0) {
          setStatusBanner({ variant: "warning", message: "الحالة Pending لكن السيرفر لم يرجّع رابط دفع. حاول مرة أخرى أو تواصل مع الدعم." });
        } else if (st === 2) {
          setStatusBanner({ variant: "danger", message: "عملية الدفع مرفوضة (Rejected)." });
          safeSetDetails((prev)=>({...(prev||{}), paymentStatus: 2}));
        } else if (st === 1) {
          setStatusBanner({ variant: "success", message: "تم الدفع بنجاح." });
          safeSetDetails((prev)=>({...(prev||{}), paymentStatus: 1}));
          advanceToStep4();
        }
      } else {
        setStatusBanner({ variant: "warning", message: "لم يتم استلام paymentUrl ولا transactionId من الخادم." });
      }
    } catch (err) {
      const m =
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.message ||
        "Failed to initiate payment.";
      // لو ظهر نفس الخطأ بتاع id، يبقى السيرفر لسه بيشوف المسار كـ {id}
      if (String(m).includes("is not valid") || String(m).includes("validation")) {
        setStatusBanner({
          variant: "danger",
          message:
            "الخادم اعتبر المسار Transactions/{id}. جرّبت مسارات بديلة تلقائيًا. لو المشكلة مستمرة، راجع اسم الـ Action في الـ backend.",
        });
      }
      toast.error(m);
    } finally {
      setInitiating(false);
    }
  };

  const advanceToStep4 = () => {
    try { if (typeof goNext === "function") return void goNext(3); } catch {}
    try { if (typeof goNext === "function") return void goNext(); } catch {}
    if (typeof setStep === "function") return setStep(3);
    toast("Payment success. Go to Ticket step.");
  };

  const handleCheckPayment = async () => {
    const txId = details?.transactionId;
    if (!txId) return setStatusBanner({ variant: "warning", message: "لا يوجد Transaction. اضغط Pay Now أولًا." });
    try {
      setChecking(true);
      const s = await checkPayment(txId);
      if (s === 1) {
        setStatusBanner({ variant: "success", message: "Payment success." });
        advanceToStep4();
      } else if (s === 0) {
        setStatusBanner({ variant: "warning", message: "Payment pending." });
      } else if (s === 2) {
        setStatusBanner({ variant: "danger", message: "Payment rejected." });
      } else {
        setStatusBanner({ variant: "secondary", message: "Unknown payment status." });
      }
    } catch (err) {
      const m = err?.response?.data?.message || err?.message || "Could not check payment status.";
      setStatusBanner({ variant: "danger", message: m });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      <h5 className="mb-3">Payment</h5>

      <div className="mb-3">
        <div className="d-flex justify-content-between">
          <span className="fw-semibold">Original Price:</span>
          <span>{(details?.originalPrice ?? amount).toLocaleString()} SAR</span>
        </div>
        <div className="d-flex justify-content-between">
          <span className="fw-semibold">Total Price:</span>
          <span>{amount.toLocaleString()} SAR</span>
        </div>
     
      </div>

      {statusBanner && (
        <div className={`alert alert-${statusBanner.variant} mb-3`} role="status">
          {statusBanner.message}
        </div>
      )}

      <div className="d-flex justify-content-between mt-4">
        <button type="button" className="btn btn-outline-secondary" onClick={goBack}>
          Back
        </button>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-warning" onClick={handlePayNow} disabled={initiating}>
            {initiating ? "Opening…" : "Pay Now"}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleCheckPayment} disabled={checking}>
            {checking ? "Checking…" : "Check Payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
