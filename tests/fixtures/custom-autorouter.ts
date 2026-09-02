export default class CustomAutorouter {
  solved = false;
  failed = false;
  iterations = 0;

  step() {
    this.iterations++;
    this.solved = true;
  }

  visualize() {
    return { points: [{ x: this.iterations, y: 0 }] };
  }

  visualizeFinalOutput() {
    return { points: [{ x: 1, y: 0, label: "custom-final-output" }] };
  }
}
