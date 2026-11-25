/**
 * Acumulador de passo fixo: a lógica roda sempre no mesmo intervalo, independente
 * da taxa de quadros. Devolve quantos passos executar neste quadro.
 */
export class FixedStep {
  private accumulator = 0

  constructor(
    readonly step: number,
    private readonly maxSteps = 5,
  ) {}

  advance(frameSeconds: number): number {
    this.accumulator += frameSeconds
    let steps = 0
    while (this.accumulator >= this.step && steps < this.maxSteps) {
      this.accumulator -= this.step
      steps++
    }
    if (steps === this.maxSteps) this.accumulator = 0
    return steps
  }
}
