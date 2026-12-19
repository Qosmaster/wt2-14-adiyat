'use strict';

function roundOne(value) {
  return Number(value.toFixed(1));
}

function calculateBmi({ weight, height, age }) {
  const heightM = height / 100;
  const rawBmi = weight / (heightM * heightM);
  const bmi = roundOne(rawBmi);

  if (age < 18) {
    return {
      bmi,
      category: 'underage',
      label: 'Adult BMI categories do not apply',
      message: 'Inputs under age 18 return a message that adult categories do not apply.',
      healthyWeightKg: null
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

  const minWeight = roundOne(18.5 * heightM * heightM);
  const maxWeight = roundOne(24.9 * heightM * heightM);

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

module.exports = {
  calculateBmi
};
