// ==========================================
// EXTRA/TELA.JS - I disegni tenuti da parte non si perdono
// Ogni tanto il browser azzera la memoria grafica (schede in secondo piano, computer che si
// risveglia, poca memoria): le tele tornano vuote e sparivano cielo, spalti e pavimenti.
// Chi prepara un disegno una volta sola lo passa a TIENI: se ne tiene una copia e la si rimette.
// ==========================================
(function (root) {
  // "copy" serve solo se i punti si hanno già in mano; se no si leggono dalla tela
  root.TIENI = function (canvas, copy) {
    const g = canvas.getContext("2d");
    let saved = copy;
    try {
      saved = saved || g.getImageData(0, 0, canvas.width, canvas.height);
    } catch (e) {
      return canvas;
    }
    // si perde anche l'ingrandimento impostato sulla tela
    const matrix = g.getTransform();
    const smooth = g.imageSmoothingEnabled;
    canvas.addEventListener("contextrestored", () => {
      g.putImageData(saved, 0, 0);
      g.setTransform(matrix);
      g.imageSmoothingEnabled = smooth;
    });
    return canvas;
  };
})(window);
