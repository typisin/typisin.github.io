// Shuffle indices so repeated labels cannot change which option is correct.
function makeQuizRound(bank) {
  function shuffle(values) {
    const copy = values.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  return shuffle(bank).map(item => {
    const order = shuffle(item.options.map((_, i) => i));
    return { ...item, options: order.map(i => item.options[i]), correct: order.indexOf(item.correct) };
  });
}
