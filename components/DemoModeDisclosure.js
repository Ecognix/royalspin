export function DemoModeDisclosure() {
  return (
    <div className="demo-mode-disclosure" role="note">
      <span className="demo-mode-disclosure-icon" aria-hidden="true">i</span>
      <span>
        <strong>Demo only:</strong> coins are simulated and have no cash value. Some games use randomized 10-bet win batches (1-3 wins, no adjacent wins); slot payouts may be adjusted around a roughly 50% profit target based on recorded deposits or balance.
      </span>
    </div>
  )
}
