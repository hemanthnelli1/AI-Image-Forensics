function Loader({ title = "Loading...", message, size = 64 }) {
  return (
    <div className="forensic-loader">
      <div className="loader-ring" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="rgba(242,240,236,0.14)"
            strokeWidth="2"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#ff2b3d"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="60 200"
          />
        </svg>
      </div>

      <h3 className="loader-title">{title}</h3>

      {message && <p className="loader-message">{message}</p>}
    </div>
  );
}

export default Loader;
