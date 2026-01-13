import React, { useEffect, useMemo, useRef, useState } from "react";
import HeaderMembership from "./HeaderMembership";
import Step1 from "./steps/Step1";
import Step2 from "./steps/Step2";
import Step3 from "./steps/Step3";
import Step4 from "./steps/Step4";

export default function MembershipWizard() {
  const [step, setStep] = useState(0);
  const [banner, setBanner] = useState(null);

  // Single source of truth for all fields used across steps
  const [details, setDetails] = useState({
    // Step 1 basics
    fullName: "",
    email: "",
    phone: "",
    idNumber: "",             // NEW: member SSN (10 digits)
    planId: 0,
    amount: 0,

    // Couple fields (shown only when planId === 4)
    partnerName: "",
    partnerEmail: "",
    partnerPhone: "",
    partnerIdNumber: "",      // NEW: partner SSN (10 digits)

    // Values filled by Step 1 on success
    memberId: 0,              // created membership id
    membershipId: 0,
    memberShipId: 0,
    membershipNumber: "",
    purchaseDate: "",
    expiryDate: "",

    // Payment / code
    paymentUrl: "",
    Code: "",
  });

  const [errors, setErrors] = useState({});
  const [paid, setPaid] = useState(false);
  const [checking, setChecking] = useState(false);
  const [paymentCheckMsg, setPaymentCheckMsg] = useState(null);
  const [paymentCheckOk, setPaymentCheckOk] = useState(false);
  const [ticketData, setTicketData] = useState(null);

  const STEP_LABELS = ["Details", "Ready", "Payment", "Ticket"];
  const PROGRESS_CLASS = ["w-25", "w-50", "w-75", "w-100"][step];

  // Fallbacks if API didn’t provide ticket fields
  const fallbackMembershipNumber = useMemo(
    () => `#${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    [paid]
  );
  const fallbackPurchaseDate = useMemo(
    () => new Date().toLocaleDateString("en-GB"),
    [paid]
  );
  const fallbackExpiryDate = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toLocaleDateString("en-GB");
  }, [paid]);

  // Standard controlled-input handler for children
  const handleDetailsChange = (e) => {
    const { name, value } = e.target;
    setDetails((prev) => ({ ...prev, [name]: value }));
  };

  // Allow Step1 to pass a target step: goNext(1)
  const goNext = (to) => {
    if (typeof to === "number" && !Number.isNaN(to)) {
      setStep(Math.max(0, Math.min(3, to)));
    } else {
      setStep((s) => Math.max(0, Math.min(3, s + 1)));
    }
  };

  const goBack = () => {
    if (step > 0) setStep((s) => s - 1);
  };

  const resetAll = () => {
    setStep(0);
    setDetails({
      fullName: "",
      email: "",
      phone: "",
      idNumber: "",
      planId: 0,
      amount: 0,

      partnerName: "",
      partnerEmail: "",
      partnerPhone: "",
      partnerIdNumber: "",

      memberId: 0,
      membershipId: 0,
      memberShipId: 0,
      membershipNumber: "",
      purchaseDate: "",
      expiryDate: "",

      paymentUrl: "",
      Code: "",
    });
    setErrors({});
    setPaid(false);
    setPaymentCheckOk(false);
    setPaymentCheckMsg(null);
    setChecking(false);
    setTicketData(null);
    setBanner(null);
  };

  // Some light theming based on the first "Next" button
  const containerRef = useRef(null);
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const nextBtn = root.querySelector(".next-btn");
    if (!nextBtn) return;
    const bg = getComputedStyle(nextBtn).backgroundColor;
    root.style.setProperty("--wizard-accent", bg);
  }, []);

  // Payment status check (mock). If paid, go to Ticket.
  // We no longer issue membership here; Step 1 already did it.
  const checkPaymentStatus = async () => {
    setChecking(true);
    setPaymentCheckMsg(null);
    setPaymentCheckOk(false);
    try {
      // Replace this with your real payment gateway verification
      const ok = true;

      setPaymentCheckOk(ok);
      setPaymentCheckMsg(ok ? "Payment confirmed." : "Payment not found yet.");

      if (ok) {
        // Ensure Step 1 actually created the member
        const createdId =
          details.memberId || details.membershipId || details.memberShipId;
        if (!createdId) {
          setBanner({
            type: "warning",
            message: "Member is not created yet. Please finish Step 1 first.",
          });
          setChecking(false);
          return;
        }

        setPaid(true);

        // Ticket data: prefer what Step 1 saved, fall back if needed
        setTicketData({
          membershipNumber:
            details.membershipNumber || fallbackMembershipNumber,
          purchaseDate: details.purchaseDate || fallbackPurchaseDate,
          expiryDate: details.expiryDate || fallbackExpiryDate,
        });

        setStep(3); // Ticket
      }
    } catch (e) {
      setPaymentCheckOk(false);
      setPaymentCheckMsg("Could not confirm payment. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="wizard-container container" ref={containerRef}>
      <HeaderMembership
        step={step}
        STEP_LABELS={STEP_LABELS}
        PROGRESS_CLASS={PROGRESS_CLASS}
      />
      <div className="card shadow-sm">
        <div className="card-body">
          {banner && (
            <div className={`alert alert-${banner.type} mb-3`} role="alert">
              {banner.message}
            </div>
          )}

          {/* Step 1 issues membership and calls goNext(1) on success */}
          <Step1
            step={step}
            errors={errors}
            handleDetailsChange={handleDetailsChange}
            details={details}
            goNext={goNext}
            setDetails={setDetails}
          />

          {/* Step 2 (discounts / totals) continues to use details.amount, details.memberId, etc. */}
          <Step2
            step={step}
            goBack={goBack}
            goNext={goNext}
            details={details}
            setDetails={setDetails}
            handleDetailsChange={handleDetailsChange}
            errors={errors}
          />

          {/* Step 3 only verifies payment and then shows the ticket */}
<Step3
  step={step}
  goBack={goBack}
  goNext={goNext}
  setStep={setStep}       
  details={details}
  setDetails={setDetails}
/>

          <Step4
            step={step}
            details={details}
            membershipNumber={
              ticketData?.membershipNumber || fallbackMembershipNumber
            }
            purchaseDate={ticketData?.purchaseDate || fallbackPurchaseDate}
            expiryDate={ticketData?.expiryDate || fallbackExpiryDate}
            resetAll={resetAll}
            goNext={goNext}
          />
        </div>
      </div>
    </div>
  );
}
