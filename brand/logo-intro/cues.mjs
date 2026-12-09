// Single timing source for picture (main.js) and sound (score.mjs). Seconds.
export const DUR = 5.6;
export const ROAD = { t0: 0.2, t1: 1.0 };              // the road unrolls from the bottom-left up into the A
export const LANE = { t0: 0.2, t1: 1.55 };             // lane dashes run along it, then settle
export const C = { t0: 0.62, t1: 1.42 };               // the C sweeps round from its tail, under the road, to the top
export const A = { t0: 1.12, t1: 1.66 };               // the A rises out of the road like a sign going up
export const DOT = { t0: 1.6, land: 1.9, t1: 2.2 };    // the destination dot drops in and lands
export const DEPTH = { t0: 1.88, t1: 2.2 };            // the yellow gets its edge; the sting hits on the landing
export const LOCKUP = { t0: 2.65, t1: 3.35 };          // mark glides left into the lockup
export const WORD = { t0: 3.1, dt: 0.045, each: 0.36 }; // letters rise one by one; "Commute" follows "CA"
export const TAG = { t0: 3.95, t1: 4.45 };               // tagline
