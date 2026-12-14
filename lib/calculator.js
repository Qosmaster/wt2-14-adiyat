'use strict';

/**
 * Pure function: calculates BMI, WHO category, and healthy weight range.
 * Performs no I/O, no console logging, and rounds only the final output values.
 *
 * @param {{ weight: number, height: number, age: number }} input
 * @returns {{
 *   bmi: number,
 *   category: string,
 *   label: string,
 *   healthyWeightKg: { min: number, max: number } | null,
 *   message?: string
 * }}
 */
function calculateBmi({ weight, height, age }) {
  const heightMeters = height / 100;
  const rawBmi = weight / (heightMeters * heightMeters);
  const bmi = Number(rawBmi.toFixed(1));

  if (age < 18) {
    return {
      bmi,
      category: 'underage',
      label: 'Under 18 (adult categories do not apply)',
      healthyWeightKg: null,
      message: 'Adult BMI categories do not apply for ages under 18.'
    };
  }

  let category;
  let label;

  if (rawBmi < 18.5) {
    category = 'underweight';
    label = 'Underweight';
  } else if (rawBmi < 25) {
    category = 'normal';
    label = 'Normal weight';
  } else if (rawBmi < 30) {
    category = 'overweight';
    label = 'Overweight';
  } else {
    category = 'obese';
    label = 'Obese';
  }

  const minWeight = Number((18.5 * heightMeters * heightMeters).toFixed(1));
  const maxWeight = Number((24.9 * heightMeters * heightMeters).toFixed(1));

  return {
    bmi,
    category,
    label,
    healthyWeightKg: {
      min: minWeight,
      max: maxWeight
    }
  };
}

module.exports = { calculateBmi };
