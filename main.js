const STOCK_CONCENTRATIONS = {
  nacl20: 3.4,
  kAcetate: 2.0,
  caGluconate10: 0.465,
  naGlycerophosphate: 1.0,
  mgso450: 4.0,
  heparin: 1000
};

function getVal(id) {
  return parseFloat(document.getElementById(id).value) || 0;
}

function showNotification(message, type) {
  const existing = document.querySelectorAll('.notification');
  existing.forEach(n => n.remove());

  const icons = {
    success: '<svg viewBox="0 0 24 24"><path d="M22 12c0 5.5-4.5 10-10 10S2 17.5 2 12 6.5 2 12 2s10 4.5 10 10z"/><path d="M8 12l3 3 5-5"/></svg>',
    warning: '<svg viewBox="0 0 24 24"><path d="M12 2L2 20h20L12 2z"/><path d="M12 10v4"/><path d="M12 16h0"/></svg>',
    error: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 8l8 8"/><path d="M16 8l-8 8"/></svg>'
  };
  const n = document.createElement('div');
  n.className = `notification notification-${type}`;
  n.innerHTML = `<span class="icon">${icons[type] || icons.error}</span><span>${message}</span>`;

  const header = document.querySelector('.app-header');
  header.insertAdjacentElement('afterend', n);
  setTimeout(() => n.remove(), 5000);
}

function initializeCollapsibles() {
  document.querySelectorAll('.collapsible-header').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
      const content = btn.nextElementSibling;
      content.classList.toggle('active');
    });
  });
}

function initializeTabs() {
  const tabs = document.querySelectorAll('.tab');
  const contents = document.querySelectorAll('.tab-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.getAttribute('data-tab');
      tabs.forEach(t => t.classList.remove('active'));
      contents.forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tabId).classList.add('active');
    });
  });
}

function updateResult(id, value, decimals = 1) {
  document.getElementById(id).textContent = Number(value).toFixed(decimals);
}

function calculateTPN(e) {
  e.preventDefault();

  const weight = getVal('weight');
  const tfi = getVal('tfi');
  if (!weight || !tfi) {
    showNotification('Please enter weight and total fluid intake.', 'error');
    return;
  }

  const feeding = getVal('feeding');
  const milkType = getVal('milkType');
  const medications = getVal('medications');
  const others = getVal('others');
  const lipids = getVal('lipids');
  const lipidConc = getVal('lipidConcentration');
  const aminoAcids = getVal('aminoAcids');
  const aaConc = getVal('aminoAcidConcentration');
  const nacl = getVal('nacl');
  const kcl = getVal('kcl');
  const caGluconate = getVal('caGluconate');
  const mgso4 = getVal('mgso4');
  const glucosePo4 = getVal('glucosePo4');
  const gir = getVal('gir');
  const dextroseConc1 = getVal('dextroseConcentration1');
  const dextroseConc2 = getVal('dextroseConcentration2');
  const traceElements = 1.0;
  const heparin = getVal('heparin');
  const overfillEnabled = document.getElementById('overfillEnabled').checked;
  const overfillFactor = overfillEnabled ? getVal('overfillFactor') || 1.0 : 1.0;

  if (overfillEnabled && overfillFactor < 1) {
    showNotification('Overfill factor must be at least 1.', 'error');
    return;
  }

  const totalAmount = weight * tfi;
  const feedingCalories = feeding * milkType;
  const tpnAmount = totalAmount - (feeding + medications + others);

  if (tpnAmount <= 0) {
    showNotification('TPN volume is zero or negative. Check deductions.', 'error');
    return;
  }

  // Bag 1
  const smofLipidsVolume = (lipids * weight) / lipidConc;
  let vitalipidsVolume = Math.min(4.0 * weight, 10.0);
  const bag1Total = smofLipidsVolume + vitalipidsVolume;
  const bag1Rate = bag1Total / 24;

  // Bag 2
  const aminoAcidsVolume = (aminoAcids * weight) / aaConc;
  const naclVolume = Math.max(0, ((nacl * weight) - (glucosePo4 * weight * 2)) / STOCK_CONCENTRATIONS.nacl20);
  const kclVolume = (kcl * weight) / STOCK_CONCENTRATIONS.kAcetate;
  const caGluconateVolume = caGluconate * weight * 4.5;
  const mgso4Volume = (mgso4 * weight) / STOCK_CONCENTRATIONS.mgso450;
  const glucosePo4Volume = (glucosePo4 * weight) / STOCK_CONCENTRATIONS.naGlycerophosphate;
  let soluvitVolume = Math.min(1.0 * weight, 1.0);
  let traceElementsVolume = Math.min(traceElements * weight, 5.0);

  const bag2Total = tpnAmount - bag1Total;
  if (bag2Total <= 0) {
    showNotification('Bag 2 volume is zero or negative. Reduce Bag 1 or increase TFI.', 'error');
    return;
  }

  const heparinDose = heparin * bag2Total;
  const heparinVolume = heparinDose / STOCK_CONCENTRATIONS.heparin;

  const nonDextroseVolume = aminoAcidsVolume + naclVolume + kclVolume + caGluconateVolume +
    mgso4Volume + glucosePo4Volume + soluvitVolume + traceElementsVolume + heparinVolume;

  const bag2Rate = bag2Total / 24;
  const totalDextroseRequired = gir * weight * 1.44;

  let dextrose1Volume = 0;
  let dextrose2Volume = 0;
  let dextrose1Type = document.getElementById('dextroseConcentration1').options[document.getElementById('dextroseConcentration1').selectedIndex].text.split(' ')[0];
  let dextrose2Type = document.getElementById('dextroseConcentration2').options[document.getElementById('dextroseConcentration2').selectedIndex].text.split(' ')[0];
  const availableDextroseVolume = Math.max(0, bag2Total - nonDextroseVolume);

  if (totalDextroseRequired > 0 && availableDextroseVolume > 0) {
    if (dextroseConc1 === 0 && dextroseConc2 === 0) {
      dextrose1Volume = availableDextroseVolume / 2;
      dextrose2Volume = availableDextroseVolume / 2;
    } else if (dextroseConc1 === 0) {
      dextrose2Volume = totalDextroseRequired / dextroseConc2;
      dextrose1Volume = Math.max(0, availableDextroseVolume - dextrose2Volume);
    } else if (dextroseConc2 === 0) {
      dextrose1Volume = totalDextroseRequired / dextroseConc1;
      dextrose2Volume = Math.max(0, availableDextroseVolume - dextrose1Volume);
    } else {
      let d1g = totalDextroseRequired / 2;
      let d2g = totalDextroseRequired / 2;
      dextrose1Volume = d1g / dextroseConc1;
      dextrose2Volume = d2g / dextroseConc2;
      const totalDV = dextrose1Volume + dextrose2Volume;
      if (totalDV > availableDextroseVolume) {
        const scale = availableDextroseVolume / totalDV;
        dextrose1Volume *= scale;
        dextrose2Volume *= scale;
        d1g = dextrose1Volume * dextroseConc1;
        d2g = dextrose2Volume * dextroseConc2;
        if ((d1g + d2g) < totalDextroseRequired && availableDextroseVolume > 0) {
          const remaining = totalDextroseRequired - (d1g + d2g);
          if (dextroseConc1 >= dextroseConc2) {
            const add = remaining / dextroseConc1;
            if (dextrose1Volume + add <= availableDextroseVolume) dextrose1Volume += add;
          } else {
            const add = remaining / dextroseConc2;
            if (dextrose2Volume + add <= availableDextroseVolume) dextrose2Volume += add;
          }
        }
      }
    }
  } else if (availableDextroseVolume > 0) {
    if (dextroseConc1 === 0) dextrose1Volume = availableDextroseVolume / 2;
    if (dextroseConc2 === 0) dextrose2Volume = availableDextroseVolume - dextrose1Volume;
  }

  const totalDextroseVolume = dextrose1Volume + dextrose2Volume;
  const actualDextroseGrams = (dextrose1Volume * dextroseConc1) + (dextrose2Volume * dextroseConc2);
  const glucoseConcentration = bag2Total > 0 && actualDextroseGrams > 0
    ? (actualDextroseGrams / bag2Total) * 100 : 0;

  // Overfill
  const overfillComponents = overfillEnabled ? overfillFactor : 1.0;
  const aaPrep = aminoAcidsVolume * overfillComponents;
  const naclPrep = naclVolume * overfillComponents;
  const kclPrep = kclVolume * overfillComponents;
  const caGluconatePrep = caGluconateVolume * overfillComponents;
  const mgso4Prep = mgso4Volume * overfillComponents;
  const glucosePo4Prep = glucosePo4Volume * overfillComponents;
  const soluvitPrep = soluvitVolume * overfillComponents;
  const traceElementsPrep = traceElementsVolume;
  const dextrose1Prep = dextrose1Volume * overfillComponents;
  const dextrose2Prep = dextrose2Volume * overfillComponents;
  const bag2Prep = Math.max(0, bag2Total - traceElementsVolume) * overfillComponents + traceElementsVolume;
  const heparinPrep = (heparin * bag2Prep) / STOCK_CONCENTRATIONS.heparin;

  document.getElementById('overfillNote').textContent = overfillEnabled
    ? `Preparation volumes include ${((overfillFactor - 1) * 100).toFixed(0)}% overfill, except trace elements`
    : 'No overfill applied. Trace elements have no overfill.';

  // Calories
  const lipidCalories = lipids * weight * (lipidConc === 0.1 ? 9 : 10);
  const aaCalories = aminoAcids * weight * 4;
  const dextroseCalories = actualDextroseGrams * 3.4;
  const totalTpnCalories = lipidCalories + aaCalories + dextroseCalories;
  const totalCalories = feedingCalories + totalTpnCalories;
  const caloriesPerKg = totalCalories / weight;

  // Ratios
  const aaGrams = aminoAcids * weight;
  const nonProteinRatio = aaGrams > 0 ? ((dextroseCalories + lipidCalories) * 6.25) / aaGrams : 0;
  const caPRatio = glucosePo4 > 0 ? caGluconate / glucosePo4 : 0;
  const caPSolubility = caGluconate + glucosePo4;
  const nitrogenAmount = aaGrams * 0.16;

  // Osmolarity
  const totalMOsm = (actualDextroseGrams * 5) + (aaGrams * 10) + (nacl * weight * 2) +
    (kcl * weight * 2) + (caGluconate * weight * 0.7) + (mgso4 * weight * 1) + (glucosePo4 * weight * 3);
  const osmolarity = tpnAmount > 0 ? totalMOsm / (tpnAmount / 1000) : 0;

  // Update UI
  updateResult('totalTpnVolume', tpnAmount);
  updateResult('totalCalories', totalCalories);
  updateResult('caloriesPerKg', caloriesPerKg);
  updateResult('nonProteinRatio', nonProteinRatio, 2);
  updateResult('caPRatio', caPRatio, 2);
  updateResult('caPSolubility', caPSolubility, 2);
  updateResult('nitrogenAmount', nitrogenAmount, 2);
  updateResult('osmolarity', osmolarity, 0);

  // Bag 1
  updateResult('smofLipidsDose', lipids, 2);
  updateResult('smofLipidsVolume', smofLipidsVolume);
  updateResult('vitalipidsDose', 4.0);
  updateResult('vitalipidsVolume', vitalipidsVolume);
  updateResult('bag1TotalVolume', bag1Total);
  updateResult('bag1Rate', bag1Rate);

  // Bag 2
  updateResult('aminoAcidsDose', aminoAcids, 2);
  updateResult('aminoAcidsVolume', aminoAcidsVolume);
  updateResult('aminoAcidsPrepVolume', aaPrep);
  updateResult('naclDose', nacl, 2);
  updateResult('naclVolume', naclVolume);
  updateResult('naclPrepVolume', naclPrep);
  updateResult('kclDose', kcl, 2);
  updateResult('kclVolume', kclVolume);
  updateResult('kclPrepVolume', kclPrep);
  updateResult('caGluconateDose', caGluconate, 2);
  updateResult('caGluconateVolume', caGluconateVolume, 2);
  updateResult('caGluconatePrepVolume', caGluconatePrep, 2);
  updateResult('mgso4Dose', mgso4, 2);
  updateResult('mgso4Volume', mgso4Volume, 2);
  updateResult('mgso4PrepVolume', mgso4Prep, 2);
  updateResult('glucosePo4Dose', glucosePo4, 2);
  updateResult('glucosePo4Volume', glucosePo4Volume, 2);
  updateResult('glucosePo4PrepVolume', glucosePo4Prep, 2);
  updateResult('soluvitDose', 1.0);
  updateResult('soluvitVolume', soluvitVolume);
  updateResult('soluvitPrepVolume', soluvitPrep);
  updateResult('traceElementsDose', traceElements);
  updateResult('traceElementsVolume', traceElementsVolume);
  updateResult('traceElementsPrepVolume', traceElementsPrep);
  updateResult('heparinDose', heparinDose);
  updateResult('heparinVolume', heparinVolume, 2);
  updateResult('heparinPrepVolume', heparinPrep, 2);
  document.getElementById('dextrose1Volume').textContent = dextrose1Volume.toFixed(1);
  document.getElementById('dextrose1Type').textContent = dextrose1Type;
  document.getElementById('dextrose1PrepVolume').textContent = dextrose1Prep.toFixed(1);
  document.getElementById('dextrose2Volume').textContent = dextrose2Volume.toFixed(1);
  document.getElementById('dextrose2Type').textContent = dextrose2Type;
  document.getElementById('dextrose2PrepVolume').textContent = dextrose2Prep.toFixed(1);
  updateResult('bag2TotalVolume', bag2Total);
  updateResult('bag2PrepVolume', bag2Prep);
  updateResult('glucoseConcentration', glucoseConcentration);
  updateResult('bag2Rate', bag2Rate);
  updateResult('girValue', gir, 2);

  // Calories
  updateResult('lipidCalories', lipidCalories);
  updateResult('aminoAcidCalories', aaCalories);
  updateResult('dextroseCalories', dextroseCalories);
  updateResult('totalTpnCalories', totalTpnCalories);
  updateResult('feedingCalories', feedingCalories);
  updateResult('totalAllCalories', totalCalories);

  const lPct = totalTpnCalories > 0 ? (lipidCalories / totalTpnCalories * 100).toFixed(1) : 0;
  const aPct = totalTpnCalories > 0 ? (aaCalories / totalTpnCalories * 100).toFixed(1) : 0;
  const dPct = totalTpnCalories > 0 ? (dextroseCalories / totalTpnCalories * 100).toFixed(1) : 0;
  document.getElementById('lipidCaloriesPercent').textContent = lPct;
  document.getElementById('aminoAcidCaloriesPercent').textContent = aPct;
  document.getElementById('dextroseCaloriesPercent').textContent = dPct;

  document.getElementById('resultsContainer').classList.add('visible');
  setTimeout(() => {
    document.getElementById('resultsContainer').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);

  if (nonDextroseVolume + totalDextroseVolume > bag2Total) {
    showNotification('Component volume exceeds available TPN volume. Reduce some components.', 'warning');
  } else {
    showNotification('TPN calculation completed successfully!', 'success');
  }
}

function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showNotification('Results copied to clipboard!', 'success');
    }).catch(() => {
      fallbackCopy(text);
    });
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  ta.style.pointerEvents = 'none';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showNotification('Results copied to clipboard!', 'success');
  } catch {
    showNotification('Could not export. Try taking a screenshot.', 'error');
  }
  document.body.removeChild(ta);
}

function exportResults() {
  const g = (id) => document.getElementById(id).textContent;

  let text = "Melhat Neonatal TPN Calculator Results\n";
  text += "=================================\n\n";
  text += `Weight: ${document.getElementById('weight').value} kg\n`;
  text += `TFI: ${document.getElementById('tfi').value} ml/kg/d\n`;
  text += `Feeding: ${document.getElementById('feeding').value || 0} ml/d\n`;
  text += `Milk: ${document.getElementById('milkType').options[document.getElementById('milkType').selectedIndex].text}\n`;
  text += `Medications: ${document.getElementById('medications').value || 0} ml/d\n`;
  text += `Other: ${document.getElementById('others').value || 0} ml/d\n`;
  text += `Line: ${document.getElementById('lineType').options[document.getElementById('lineType').selectedIndex].text}\n\n`;
  text += `Total TPN Volume: ${g('totalTpnVolume')} ml/d\n`;
  text += `Total Calories: ${g('totalCalories')} kcal/d\n`;
  text += `Calories/kg: ${g('caloriesPerKg')} kcal/kg/d\n`;
  text += `Non-protein:Protein: ${g('nonProteinRatio')}\n`;
  text += `Ca/P Ratio: ${g('caPRatio')}\n`;
  text += `Ca/P Solubility: ${g('caPSolubility')} mmol/kg/d\n`;
  text += `Osmolarity: ${g('osmolarity')} mOsm/L\n`;
  text += `Nitrogen: ${g('nitrogenAmount')} g\n\n`;
  text += "Bag 1 (Lipids):\n";
  text += `  Smof Lipids: ${g('smofLipidsVolume')} ml/d (${g('smofLipidsDose')} g/kg/d)\n`;
  text += `  Vitalipid: ${g('vitalipidsVolume')} ml/d\n`;
  text += `  Total: ${g('bag1TotalVolume')} ml/d @ ${g('bag1Rate')} ml/hr\n\n`;
  text += "Bag 2 (Amino Acids & Electrolytes):\n";
  text += `  Amino Acids: ${g('aminoAcidsVolume')} ml/d (${g('aminoAcidsDose')} g/kg/d)\n`;
  text += `  NaCl 20%: ${g('naclVolume')} ml/d (${g('naclDose')} mmol/kg/d)\n`;
  text += `  K Acetate: ${g('kclVolume')} ml/d (${g('kclDose')} mmol/kg/d)\n`;
  text += `  Ca Gluconate 10%: ${g('caGluconateVolume')} ml/d (${g('caGluconateDose')} mmol/kg/d)\n`;
  text += `  MgSO4 50%: ${g('mgso4Volume')} ml/d (${g('mgso4Dose')} mmol/kg/d)\n`;
  text += `  Na Glycerophosphate: ${g('glucosePo4Volume')} ml/d (${g('glucosePo4Dose')} mmol/kg/d)\n`;
  text += `  Soluvit: ${g('soluvitVolume')} ml/d\n`;
  text += `  Trace Elements: ${g('traceElementsVolume')} ml/d\n`;
  text += `  Heparin: ${g('heparinVolume')} ml/d\n`;
  text += `  Total: ${g('bag2TotalVolume')} ml/d @ ${g('bag2Rate')} ml/hr\n\n`;
  text += "Calories:\n";
  text += `  Lipids: ${g('lipidCalories')} kcal/d (${g('lipidCaloriesPercent')}%)\n`;
  text += `  Amino Acids: ${g('aminoAcidCalories')} kcal/d (${g('aminoAcidCaloriesPercent')}%)\n`;
  text += `  Dextrose: ${g('dextroseCalories')} kcal/d (${g('dextroseCaloriesPercent')}%)\n`;
  text += `  Total: ${g('totalTpnCalories')} kcal/d\n`;
  text += `  + Feeding: ${g('feedingCalories')} kcal/d\n`;
  text += `  Grand Total: ${g('totalAllCalories')} kcal/d\n\n`;
  text += `Generated: ${new Date().toLocaleString()}`;

  if (navigator.share) {
    navigator.share({ title: 'Melhat TPN Results', text }).then(() => {
      showNotification('Results exported!', 'success');
    }).catch(() => {
      copyToClipboard(text);
    });
  } else {
    copyToClipboard(text);
  }
}

function resetForm() {
  document.getElementById('tpnForm').reset();
  document.getElementById('traceElements').value = 1;
  document.getElementById('lipidConcentration').value = 0.2;
  document.getElementById('aminoAcidConcentration').value = 0.2;
  document.getElementById('dextroseConcentration1').value = 0.1;
  document.getElementById('dextroseConcentration2').value = 0.25;
  document.getElementById('overfillEnabled').checked = true;
  document.getElementById('overfillFactor').value = 1.5;
  document.getElementById('overfillFactor').disabled = false;
  document.getElementById('resultsContainer').classList.remove('visible');
  window.scrollTo(0, 0);
}

document.addEventListener('DOMContentLoaded', () => {
  initializeCollapsibles();
  initializeTabs();

  document.getElementById('overfillEnabled').addEventListener('change', function() {
    document.getElementById('overfillFactor').disabled = !this.checked;
    document.getElementById('overfillFactor').value = this.checked ? '1.5' : '1.0';
  });

  document.getElementById('tpnForm').addEventListener('submit', calculateTPN);
  document.getElementById('resetBtn').addEventListener('click', resetForm);
  document.getElementById('newCalculationBtn').addEventListener('click', resetForm);
  document.getElementById('exportBtn').addEventListener('click', exportResults);
});
