const HeaderMembership = ({STEP_LABELS , step,PROGRESS_CLASS}) => {
  return (
    <>
      {/* Header */}
      <div className="text-center mb-4">
        <h1 className="h3 fw-bold">Membership System</h1>
        <p className="text-muted mb-0">Details → Ready → Payment → Ticket</p>
      </div>

      {/* Stepper */}
      <ul
        className="nav nav-pills justify-content-between stepper"
        role="tablist"
      >
        {STEP_LABELS.map((label, i) => (
          <li className="nav-item flex-fill" key={label}>
            <span
              className={
                "nav-link w-100 text-center " +
                (step === i ? "active " : "") +
                (step > i ? "completed " : "") +
                (step < i ? "disabled " : "")
              }
              aria-current={step === i ? "step" : undefined}
            >
              <span className="badge rounded-pill me-2">{i + 1}</span>
              <span className="label-text">{label}</span>
            </span>
          </li>
        ))}
      </ul>

      {/* Progress */}
      <div
        className="progress my-3"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div
          className={`progress-bar ${PROGRESS_CLASS}`}
          aria-label="Wizard progress"
        />
      </div>
    </>
  );
};

export default HeaderMembership;
