// Shows the server's message and, for a 400 validation answer, one line per failing field
function ErrorMessage({ error }) {
  if (!error) return null

  return (
    <div className="form-error" role="alert">
      <p>{error.message}</p>
      {error.details?.length > 0 && (
        <ul>
          {error.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default ErrorMessage
