// Shared, made-up datasets. Generated from a fixed seed so every lesson (and every visit) sees the same numbers.

import { rng, gaussian } from './random.js';

/**
 * Revision data: hours of revision (x) and exam mark out of 100 (y) for 24 imaginary students.
 * Made up: mark ≈ 30 + 6 × hours, plus noise. Hours are to the nearest half hour, marks are whole numbers.
 */
export const revision = (() => {
  const rand = rng(20261210);
  const noise = gaussian(rand);
  const x = [];
  const y = [];
  for (let i = 0; i < 24; i++) {
    const hours = Math.round((0.5 + 9 * rand()) * 2) / 2;
    const mark = Math.round(Math.min(99, Math.max(3, 30 + 6 * hours + 8 * noise())));
    x.push(hours);
    y.push(mark);
  }
  return { x, y, n: x.length };
})();

/** Means of x, y, x², xy, y²: enough to evaluate the mean squared error of any line in O(1). */
export function moments({ x, y }) {
  const n = x.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sx += x[i]; sy += y[i]; sxx += x[i] * x[i]; sxy += x[i] * y[i]; syy += y[i] * y[i];
  }
  return { n, mx: sx / n, my: sy / n, mxx: sxx / n, mxy: sxy / n, myy: syy / n };
}

/**
 * Mean squared error of the line y = w x + b, from the moments:
 * mean((w x + b − y)²) = w² E[x²] + b² + E[y²] + 2wb E[x] − 2w E[xy] − 2b E[y]
 */
export function mseFromMoments(mo, w, b) {
  return w * w * mo.mxx + b * b + mo.myy + 2 * w * b * mo.mx - 2 * w * mo.mxy - 2 * b * mo.my;
}

/** Gradient of that error with respect to (w, b). */
export function mseGrad(mo, w, b) {
  return [
    2 * (w * mo.mxx + b * mo.mx - mo.mxy),
    2 * (w * mo.mx + b - mo.my),
  ];
}

/** The best line by least squares (closed form). Used only to check answers. */
export function leastSquares(mo) {
  const w = (mo.mxy - mo.mx * mo.my) / (mo.mxx - mo.mx * mo.mx);
  return { w, b: mo.my - w * mo.mx };
}

/**
 * Flats: three features and the monthly rent (£) for 40 imaginary flats in an imaginary city.
 * Made up: rent ≈ 500 + 13 × area + 90 × bedrooms − 40 × distance, plus noise.
 * The features have very different scales on purpose (lesson 4 is about what that does to training).
 */
export const flats = (() => {
  const rand = rng(20261214);
  const noise = gaussian(rand);
  const features = ['area', 'bedrooms', 'distance'];
  const units = ['m²', '', 'km'];
  const X = [];
  const y = [];
  for (let i = 0; i < 40; i++) {
    const area = Math.round(28 + 82 * rand() ** 1.2);
    const bedrooms = Math.min(4, Math.max(1, Math.round(area / 30 + 0.8 * noise())));
    const distance = Math.round((0.5 + 13.5 * rand() ** 1.3) * 10) / 10;
    const rent = Math.round((500 + 13 * area + 90 * bedrooms - 40 * distance + 110 * noise()) / 5) * 5;
    X.push([area, bedrooms, distance]);
    y.push(rent);
  }
  return { features, units, X, y, n: y.length, d: features.length };
})();
