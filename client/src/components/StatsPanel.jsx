function StatsPanel({ stats, error }) {
  return (
    <section className="stats-section">
      <h2>Library Overview</h2>

      {error && <p>{error}</p>}
      {!stats && !error && <p>Loading statistics...</p>}

      {stats && (
        <>
          <div className="stats-list">
            <div className="stat-item">
              <span>Total Books</span>
              <strong>{stats.total}</strong>
            </div>

            <div className="stat-item">
              <span>Read</span>
              <strong>{stats.read}</strong>
            </div>

            <div className="stat-item">
              <span>Unread</span>
              <strong>{stats.unread}</strong>
            </div>

            <div className="stat-item">
              <span>Average Rating</span>
              <strong>{stats.averageRating === null ? 'N/A' : stats.averageRating}</strong>
            </div>
          </div>

          <div className="genre-stats">
            <h3>Books by Genre</h3>

            {Object.entries(stats.byGenre).map(([genre, count]) => (
              <p key={genre}>
                {genre}: <strong>{count}</strong>
              </p>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

export default StatsPanel
