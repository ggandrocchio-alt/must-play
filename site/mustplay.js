// Indice must.play: 0–100; una durata assente non equivale a zero ore.
function mustplay(score, hours) {
  if (!Number.isFinite(score) || score < 0 || score > 100 ||
      !Number.isFinite(hours) || hours <= 0) return null;
  return Math.round((score / Math.sqrt(1 + hours / 10)) * 10) / 10;
}
