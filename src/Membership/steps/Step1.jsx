import { useEffect, useState, useMemo } from "react";
import {
  getAllMembershipPlans,
  PostMembershipIssue,
  getMemberByEmail,
} from "../../api/Api";

const Step1 = ({ step, errors, handleDetailsChange, details, goNext, setDetails }) => {
  // ====== regex rules (unchanged behavior) ======
  const phoneRe = /^05\d{8}$/;                  // 05 + 8 digits
  const idRe    = /^\d{10}$/;                   // exactly 10 digits
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // must include @ and a dot
  const nameRe  = /^[\p{L}\s]+$/u;              // letters + spaces (multi-language)

  // ====== input sanitizers (no functionality change) ======
  const stripAngles   = (s) => String(s || "").replace(/[<>]/g, "");
  const onlyLetters   = (s) => stripAngles(s).replace(/[^\p{L}\s]/gu, "");
  const onlyDigits    = (s, max = 99) => stripAngles(s).replace(/\D/g, "").slice(0, max);
  const cleanEmail    = (s) => stripAngles(String(s || "").replace(/\s+/g, ""));
  const onlyAlnum     = (s) => stripAngles(s).replace(/[^\p{L}0-9]/gu, ""); // متاح لو احتجته لاحقًا

  // ====== error extraction helpers (unchanged) ======
  const pickErrorMessage = (err) => {
    try {
      if (!err) return "";
      if (typeof err === "string") return err;
      if (typeof err.message === "string" && err.message) return err.message;

      const res  = err.response || err;
      const data = res?.data ?? res;

      if (data && typeof data === "object") {
        if (data.errors && typeof data.errors === "object") {
          const parts = [];
          for (const [k, v] of Object.entries(data.errors)) {
            if (Array.isArray(v)) parts.push(`${k}: ${v.join(", ")}`);
            else parts.push(`${k}: ${String(v)}`);
          }
          if (parts.length) return parts.join("\n");
        }
        if (typeof data.message === "string" && data.message) return data.message;
        if (typeof data.title === "string" && data.title) return data.title;
      }
      if (typeof res?.statusText === "string" && res.statusText) return res.statusText;
      return "";
    } catch {
      return "";
    }
  };

  const membershipAlreadyExists = (err) => {
    try {
      const sink = [];
      const push = (v) => { if (typeof v === "string" && v) sink.push(v.toLowerCase()); };
      const walk = (obj, d = 0) => {
        if (!obj || d > 5) return;
        if (typeof obj === "string") return push(obj);
        if (Array.isArray(obj)) return obj.forEach((x) => walk(x, d + 1));
        if (typeof obj === "object") return Object.values(obj).forEach((x) => walk(x, d + 1));
      };
      walk(err?.response?.data ?? err);
      const blob = sink.join(" | ");
      return blob.includes("membership already exist");
    } catch {
      return false;
    }
  };

  // ====== state ======
  const [plans, setPlans]     = useState([]);
  const [banner, setBanner]   = useState(null);
  const [loading, setLoading] = useState(true);

  const planId = Number(details.planId ?? details.membershipCardId ?? 0);
  const showCoupleFields = planId === 4; // couple plan id (as before)

  // ====== fetch plans (unchanged) ======
  useEffect(() => {
    const run = async () => {
      try {
        const res = await getAllMembershipPlans();
        setPlans(res?.data || []);
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Something went wrong.";
        setBanner({ type: "danger", message: msg });
        console.error("Error fetching plans:", err);
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  // ====== local inline validation (messages only; behavior unchanged) ======
  const localErrors = useMemo(() => {
    const e = {};
    const v = details || {};

    // required + format (and angles are already stripped by inputs)
    if (!v.fullName?.trim()) e.fullName = "Full name is required.";
    else if (!nameRe.test(v.fullName)) e.fullName = "Full name must contain letters only.";

    if (!v.email?.trim()) e.email = "Email is required.";
    else if (!emailRe.test(v.email)) e.email = 'Enter a valid email (must include "@" and a dot).';

    if (!v.phone?.trim()) e.phone = "Phone is required.";
    else if (!phoneRe.test(v.phone)) e.phone = "Phone must be 05 followed by 8 digits.";

    if (!v.idNumber?.trim()) e.idNumber = "ID Number (SSN) is required.";
    else if (!idRe.test(v.idNumber)) e.idNumber = "ID Number (SSN) must be 10 digits.";

    if (!v.planId) e.planId = "Please select a plan.";

    if (showCoupleFields) {
      if (!v.partnerName?.trim()) e.partnerName = "Partner name is required.";
      else if (!nameRe.test(v.partnerName)) e.partnerName = "Partner name must contain letters only.";

      if (!v.partnerEmail?.trim()) e.partnerEmail = "Partner email is required.";
      else if (!emailRe.test(v.partnerEmail)) e.partnerEmail = 'Enter a valid email (must include "@" and a dot).';

      if (!v.partnerPhone?.trim()) e.partnerPhone = "Partner phone is required.";
      else if (!phoneRe.test(v.partnerPhone)) e.partnerPhone = "Partner phone must be 05 followed by 8 digits.";

      if (!v.partnerIdNumber?.trim()) e.partnerIdNumber = "Partner ID Number is required.";
      else if (!idRe.test(v.partnerIdNumber)) e.partnerIdNumber = "Partner ID Number must be 10 digits.";
    }
    return e;
  }, [details, showCoupleFields]);

  const mergedErrors = { ...(localErrors || {}), ...(errors || {}) };

  // ====== building payload / handlers (unchanged) ======
  const buildPayload = () => {
    const selectedPlan = plans.find((p) => p.id === Number(details.planId));
    const price = Number(details.amount ?? selectedPlan?.price ?? 0);

    const payload = {
      userEmail: (details.email || "").trim(),
      phone: (details.phone || "").replace(/\s+/g, ""),
      fullname: (details.fullName || "").trim(),
      ssn: (details.idNumber || "").trim(),
      membershipCardId: Number(details.planId),
      price,
    };
    if (showCoupleFields) {
      payload.partnerEmail = (details.partnerEmail || "").trim();
      payload.partnerName  = (details.partnerName  || "").trim();
      payload.partnerPhone = (details.partnerPhone || "").replace(/\s+/g, "");
      payload.partnerSsn   = (details.partnerIdNumber || "").trim();
    }
    return payload;
  };

  const handlePlanChange = (e) => {
    const { name, value } = e.target;
    const selectedPlan = plans.find((p) => p.id === Number(value));
    setDetails((prev) => ({
      ...prev,
      [name]: value,
      ...(selectedPlan?.price ? { amount: selectedPlan.price } : {}),
    }));
  };

  const hasAnyInlineError = Object.keys(localErrors).length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (hasAnyInlineError) {
      setBanner?.({ type: "warning", message: "Please fix the highlighted fields." });
      return;
    }

    const payload = buildPayload();
    try {
      const response = await PostMembershipIssue(payload);
      const ok   = response?.statusCode === 200 || response?.status === 200;
      const data = response?.data ?? {};
      if (!ok || !data) {
        const msg = pickErrorMessage(response) || "Validation failed. Please check your entries.";
        throw new Error(msg);
      }

      // success path (unchanged)
      setDetails((prev) => ({
        ...prev,
        memberId: data.id,
        membershipId: data.id,
        membershipNumber: data.membershipNumber,
        purchaseDate: data.bookingDate || data.purchaseDate,
        expiryDate:   data.expiry      || data.expiryDate,
        qrCode: data.qrCode,
      }));
      goNext();
    } catch (error) {
      // special-case: already exists
      if (membershipAlreadyExists(error)) {
        setBanner?.({ type: "info", message: "Membership already exists. Continuing to Step 2." });
        try {
          const memberData = await getMemberByEmail(details.email);
          if (memberData?.statusCode === 200 && memberData?.data?.id) {
            setDetails((prev) => ({
              ...prev,
              memberId: memberData.data.id,
              membershipId: memberData.data.id,
              membershipNumber: memberData.data.membershipNumber,
              purchaseDate: memberData.data.bookingDate || memberData.data.purchaseDate,
              expiryDate: memberData.data.expiry || memberData.data.expiryDate,
              qrCode: memberData.data.qrCode,
            }));
            goNext();
            return;
          }
        } catch (e) {
          // fallthrough to generic error
        }
      }
      const message = pickErrorMessage(error) || "Member cannot be registered with 2 emails.";
      setBanner?.({ type: "warning", message });
    }
  };

  // NOTE: keep hooks above; early-return after hooks only
  if (step !== 0) return null;

  // ====== UI ======
  return (
    <>
      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-3">
          {/* Full name (letters only) */}
          <div className="col-12">
            <label htmlFor="fullName" className="form-label">Full name</label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              className={"form-control " + (mergedErrors.fullName ? "is-invalid" : "")}
              value={details.fullName || ""}
              onChange={(e) =>
                handleDetailsChange({
                  target: { name: "fullName", value: onlyLetters(e.target.value) },
                })
              }
              placeholder="Jane Doe"
            />
            {mergedErrors.fullName && <div className="invalid-feedback">{mergedErrors.fullName}</div>}
          </div>

          {/* Email (cleans spaces + blocks < >) */}
          <div className="col-md-6">
            <label htmlFor="email" className="form-label">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              className={"form-control " + (mergedErrors.email ? "is-invalid" : "")}
              value={details.email || ""}
              onChange={(e) =>
                handleDetailsChange({
                  target: { name: "email", value: cleanEmail(e.target.value) },
                })
              }
              placeholder="jane@example.com"
            />
            {mergedErrors.email && <div className="invalid-feedback">{mergedErrors.email}</div>}
          </div>

          {/* Phone (digits only, max 10) */}
          <div className="col-md-6">
            <label htmlFor="phone" className="form-label">Phone (KSA, 05 + 8 digits)</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              pattern="^05\\d{8}$"
              className={"form-control " + (mergedErrors.phone ? "is-invalid" : "")}
              value={details.phone || ""}
              onChange={(e) =>
                handleDetailsChange({
                  target: { name: "phone", value: onlyDigits(e.target.value, 10) },
                })
              }
              placeholder="05XXXXXXXX"
            />
            {mergedErrors.phone && <div className="invalid-feedback">{mergedErrors.phone}</div>}
          </div>

          {/* ID Number (digits only, exactly 10) */}
          <div className="col-md-6">
            <label htmlFor="idNumber" className="form-label">ID Number (10 digits)</label>
            <input
              id="idNumber"
              name="idNumber"
              type="text"
              inputMode="numeric"
              pattern="^\\d{10}$"
              className={"form-control " + (mergedErrors.idNumber ? "is-invalid" : "")}
              value={details.idNumber || ""}
              onChange={(e) =>
                handleDetailsChange({
                  target: { name: "idNumber", value: onlyDigits(e.target.value, 10) },
                })
              }
              placeholder="XXXXXXXXXX"
            />
            {mergedErrors.idNumber && <div className="invalid-feedback">{mergedErrors.idNumber}</div>}
          </div>

          {/* Plan */}
          <div className="col-md-6">
            <label className="form-label">Membership Plan</label>
            {loading ? (
              <p>Loading plans...</p>
            ) : (
              <>
                <select
                  name="planId"
                  className={"form-select " + (mergedErrors.planId ? "is-invalid" : "")}
                  value={details.planId || ""}
                  onChange={handlePlanChange}
                  required
                >
                  <option value="">-- Select Plan --</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.serviceCategory === 0
                        ? "woman"
                        : plan.serviceCategory === 1
                        ? "man"
                        : "couple"}{" "}
                      ({plan.price} SAR)
                    </option>
                  ))}
                </select>
                {mergedErrors.planId && (
                  <div className="invalid-feedback d-block">{mergedErrors.planId}</div>
                )}
              </>
            )}
          </div>

          {/* Couple fields */}
          {showCoupleFields && (
            <div className="col-12 mt-3">
              <div className="subsection">
                <div className="row g-3">
                  {/* Partner name (letters only) */}
                  <div className="col-md-3">
                    <label htmlFor="partnerName" className="form-label">Partner name</label>
                    <input
                      id="partnerName"
                      name="partnerName"
                      type="text"
                      className={"form-control " + (mergedErrors.partnerName ? "is-invalid" : "")}
                      value={details.partnerName || ""}
                      onChange={(e) =>
                        handleDetailsChange({
                          target: { name: "partnerName", value: onlyLetters(e.target.value) },
                        })
                      }
                      placeholder="John Doe"
                    />
                    {mergedErrors.partnerName && (
                      <div className="invalid-feedback">{mergedErrors.partnerName}</div>
                    )}
                  </div>

                  {/* Partner email */}
                  <div className="col-md-3">
                    <label htmlFor="partnerEmail" className="form-label">Partner email</label>
                    <input
                      id="partnerEmail"
                      name="partnerEmail"
                      type="email"
                      className={"form-control " + (mergedErrors.partnerEmail ? "is-invalid" : "")}
                      value={details.partnerEmail || ""}
                      onChange={(e) =>
                        handleDetailsChange({
                          target: { name: "partnerEmail", value: cleanEmail(e.target.value) },
                        })
                      }
                      placeholder="john@example.com"
                    />
                    {mergedErrors.partnerEmail && (
                      <div className="invalid-feedback">{mergedErrors.partnerEmail}</div>
                    )}
                  </div>

                  {/* Partner phone (digits only) */}
                  <div className="col-md-3">
                    <label htmlFor="partnerPhone" className="form-label">Partner phone (KSA)</label>
                    <input
                      id="partnerPhone"
                      name="partnerPhone"
                      type="tel"
                      inputMode="numeric"
                      pattern="^05\\d{8}$"
                      className={"form-control " + (mergedErrors.partnerPhone ? "is-invalid" : "")}
                      value={details.partnerPhone || ""}
                      onChange={(e) =>
                        handleDetailsChange({
                          target: { name: "partnerPhone", value: onlyDigits(e.target.value, 10) },
                        })
                      }
                      placeholder="05XXXXXXXX"
                    />
                    {mergedErrors.partnerPhone && (
                      <div className="invalid-feedback">{mergedErrors.partnerPhone}</div>
                    )}
                  </div>

                  {/* Partner ID (digits only, 10) */}
                  <div className="col-md-3">
                    <label htmlFor="partnerIdNumber" className="form-label">Partner ID Number</label>
                    <input
                      id="partnerIdNumber"
                      name="partnerIdNumber"
                      type="text"
                      inputMode="numeric"
                      pattern="^\\d{10}$"
                      className={"form-control " + (mergedErrors.partnerIdNumber ? "is-invalid" : "")}
                      value={details.partnerIdNumber || ""}
                      onChange={(e) =>
                        handleDetailsChange({
                          target: { name: "partnerIdNumber", value: onlyDigits(e.target.value, 10) },
                        })
                      }
                      placeholder="XXXXXXXXXX"
                    />
                    {mergedErrors.partnerIdNumber && (
                      <div className="invalid-feedback">{mergedErrors.partnerIdNumber}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {banner && (
          <div className={`alert alert-${banner.type || "danger"} mt-3`} role="status">
            <pre className="m-0" style={{ whiteSpace: "pre-wrap" }}>{banner.message}</pre>
          </div>
        )}

        <div className="d-flex justify-content-between mt-4">
          <button type="button" className="btn btn-outline-secondary" disabled>
            Back
          </button>
          <button type="submit" className="btn btn-primary next-btn">
            Next: Ready
          </button>
        </div>
      </form>
    </>
  );
};

export default Step1;
