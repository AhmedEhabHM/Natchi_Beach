import React from "react";
import logo2 from './logo.png';
/**
 * Step4 – Ticket (your design/classes)
 * - Shows member email + phone, and partner name if present (couple).
 * - Renders QR if found in details.qrCode or common alternates.
 */
export default function Step4({
  step,
  details,
  membershipNumber,
  purchaseDate,
  expiryDate,
  resetAll,
}) {
  if (step !== 3) return null;

  const name = details?.fullName || "Member";
  const number = details?.idNumber || "-";
  const purchased = purchaseDate || details?.purchaseDate || "-";
  const expires = expiryDate || details?.expiryDate || "-";

  // extra fields to show
  const email = details?.email || "";
  const phone = details?.phone || "";
  const partnerName = details?.partnerName || "";

  const partnerIdNumber = details?.partnerIdNumber || "";
const partnerPhone = details?.partnerPhone || ""; const partnerEmail = details?.partnerEmail || "";
  // Strict couple detection: membership card id=4 & planId=4
  const cardId = Number(
    details?.membershipCardId ?? details?.cardId ?? details?.membershipCard?.id ?? details?.data?.membershipCardId ?? details?.ticketData?.membershipCardId ?? NaN
  );
  const planId = Number(
    details?.planId ?? details?.planID ?? details?.plan?.id ?? details?.data?.planId ?? details?.ticketData?.planId ?? NaN
  );
  const isCouples = (cardId === 4 && planId === 4) || Boolean(partnerName || partnerEmail || partnerPhone);
// Try multiple places for QR (backends differ)
  const qrRaw =
    details?.qrCode ||
    details?.data?.qrCode ||
    details?.ticketData?.qrCode ||
    "";

  // Convert to data URL if needed
  let qrSrc = null;
  if (qrRaw) {
    if (qrRaw.startsWith("data:image/")) {
      qrSrc = qrRaw;
    } else if (qrRaw.trim().startsWith("<svg")) {
      // SVG string
      qrSrc = `data:image/svg+xml;utf8,${encodeURIComponent(qrRaw)}`;
    } else {
      // assume base64 PNG
      qrSrc = `data:image/png;base64,${qrRaw}`;
    }
  }

  return (
    <>
      {step === 3 && (
        <div className="ticket-step">
          <div className="alert alert-success" role="alert">
            Payment successful. Your ticket is ready!
          </div>

          <div className="row g-4">
            <div className="col-lg-6">
              <div className="card border rounded-4 overflow-hidden shadow-sm">
                <div className="card-header bg-light border-bottom p-4">
                  <h3 className="h5 fw-semibold text-dark mb-0">Member card info</h3>
                </div>

                <div className="card-body p-4">
                  <div className="ticket-gradient rounded-4 p-4 mb-4 position-relative overflow-hidden">
                    <div className="ticket-gradient-overlay"></div>
                    <div className="ticket-brand d-flex align-items-center justify-content-center">
                    <img src={logo2} alt="logo" width={200}></img>
                 
                    </div>
                  </div>

                  <div className="mb-4">
                    <div className="d-flex justify-content-between py-2 border-bottom">
                      <span className="text-muted">Member name:</span>
                      <span className="fw-medium">{name}</span>
                    </div>

                    {/* NEW: email */}
                    {email && (
                      <div className="d-flex justify-content-between py-2 border-bottom">
                        <span className="text-muted">Email:</span>
                        <span className="fw-medium">{email}</span>
                      </div>
                    )}

                    {/* NEW: phone */}
                    {phone && (
                      <div className="d-flex justify-content-between py-2 border-bottom">
                        <span className="text-muted">Phone:</span>
                        <span className="fw-medium">{phone}</span>
                      </div>
                    )}

                    {/* NEW: partner name (shown if provided → couple) */}
                    {partnerName && (
                      <div className="d-flex justify-content-between py-2 border-bottom">
                        <span className="text-muted">Partner name:</span>
                        <span className="fw-medium">{partnerName}</span>
                      
                    
                    </div>
                    )}

                    {/* partner phone (couple only) */}
                    {isCouples && partnerPhone && (
                      <div className="d-flex justify-content-between py-2 border-bottom">
                        <span className="text-muted">Partner phone:</span>
                        <span className="fw-medium">{partnerPhone}</span>
                      </div>
                    )}

                    {/* partner email (couple only) */}
                    {isCouples && partnerEmail && (
                      <div className="d-flex justify-content-between py-2 border-bottom">
                        <span className="text-muted">Partner email:</span>
                        <span className="fw-medium">{partnerEmail}</span>
                      </div>
                    )}

  {isCouples && partnerIdNumber && (
                      <div className="d-flex justify-content-between py-2 border-bottom">
                        <span className="text-muted">Partner ID number:</span>
                        <span className="fw-medium">{partnerIdNumber}</span>
                      </div>
                    )}
                    <div className="d-flex justify-content-between py-2 border-bottom">
                      <span className="text-muted">ID number:</span>
                      <span className="fw-medium">{number}</span>
                    </div>
                    <div className="d-flex justify-content-between py-2 border-bottom">
                      <span className="text-muted">Booking day:</span>
                      <span className="fw-medium">{purchased}</span>
                    </div>

                    <div className="d-flex justify-content-between py-2 border-bottom">
                      <span className="text-muted">Expiry Booking:</span>
                      <span className="fw-medium">{expires}</span>
                    </div>
                  </div>

                  <div className="d-flex justify-content-between align-items-end mb-4">
                    <span className="text-muted small">QR code</span>
                    <div className="qr-box">
                      {qrSrc ? (
                        <img
                          src={qrSrc}
                          alt="Membership QR"
                          className="qr-img"
                          style={{ width: 160, height: 160, objectFit: "contain" }}
                        />
                      ) : (
                        <div
                          className="bg-light rounded-3 d-flex align-items-center justify-content-center"
                          style={{ width: 160, height: 160 }}
                        >
                          <span className="small text-muted">QR not available</span>
                        </div>
                      )}
                    </div>
                  </div>

          

                  <div className="d-flex gap-2">
                    <button className="flex-fill wallet-btn wallet-apple" type="button">
                      <div className="d-flex align-items-center gap-2">
                        <div className="wallet-icon"></div>
                        <div className="text-start">
                          <div className="small opacity-75">Add to</div>
                          <div className="small fw-medium">Apple Wallet</div>
                        </div>
                      </div>
                    </button>
                    <button className="flex-fill wallet-btn wallet-google" type="button">
                      <div className="d-flex align-items-center gap-2">
                        <div className="wallet-icon"></div>
                        <div className="text-start">
                          <div className="small opacity-75">Add to</div>
                          <div className="small fw-medium">Google Wallet</div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="card border rounded-4 overflow-hidden shadow-sm">
                <div className="card-body p-5">
                  <h3 className="h4 fw-bold text-center mb-5">Digital member card</h3>

                  <div className="d-flex align-items-center justify-content-center gap-3 mb-5 flex-column">
                    <div className=" text-center">Membership Benefits:</div>
                    <div className=" text-center" >Unlimited access to the resort throughout the year</div>
                  </div>

                  <ul className=" mb-5">
                    <li>Visit vip place</li>
                    <li>Exclusive discounts on food and beverages</li>
                    <li>Priority booking for members-only Natchi events</li>
                    <li>VIP seating reservations at the beach and club areas</li>
                  </ul>

                  <button
                    className="w-100 btn rounded-4 py-3 h5 fw-semibold mb-5 ticket-download-btn"
                    type="button"
                    onClick={() => window.print()}
                  >
                    Download membership card
                  </button>

                  <div className="border-top border-2 border-dashed mb-4"></div>

                  <div className="text-center">
                    <div className="barcode" aria-hidden="true"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="d-flex gap-2 justify-content-between mt-4">
            <button className="btn btn-outline-primary" type="button" onClick={() => window.print()}>
              Print
            </button>
            <button className="btn btn-secondary" type="button" onClick={resetAll}>
              New Registration
            </button>
          </div>
        </div>
      )}
    </>
  );
}