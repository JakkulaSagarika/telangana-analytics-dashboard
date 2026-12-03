function RetryMessage({ message, onRetry, retryLabel = "Try again", role = "alert" }) {
  return (
    <div className={`request-message request-message-${role === "status" ? "status" : "error"}`} role={role} aria-live={role === "alert" ? "assertive" : "polite"}>
      <p>{message}</p>
      {onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
    </div>
  );
}

export default RetryMessage;
