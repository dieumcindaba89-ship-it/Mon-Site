"use strict";

const STORAGE_KEY = "diemci-business-data-v1";
const CURRENCIES = ["FC", "USD"];
const OPERATION_TYPES = [
  "entree",
  "sortie",
  "depense",
  "benefice",
  "perte",
  "interet"
];

const TYPE_LABELS = {
  entree: "Entrée d’argent",
  sortie: "Sortie d’argent",
  depense: "Dépense",
  benefice: "Bénéfice",
  perte: "Perte",
  interet: "Intérêt"
};

const balanceElements = {
  FC: document.getElementById("balance-fc"),
  USD: document.getElementById("balance-usd")
};

const capitalForm = document.getElementById("capital-form");
const operationForm = document.getElementById("operation-form");
const operationsList = document.getElementById("operations-list");
const emptyHistoryRow = document.getElementById("empty-history-row");
const formMessage = document.getElementById("form-message");
const saveOperationButton = document.getElementById("save-operation-button");
const cancelEditButton = document.getElementById("cancel-edit-button");

let storageReady = true;
let state;

function createEmptyState() {
  return {
    capital: {
      FC: 0,
      USD: 0
    },
    operations: []
  };
}

function isValidState(data) {
  if (
    !data ||
    typeof data !== "object" ||
    !data.capital ||
    !Array.isArray(data.operations)
  ) {
    return false;
  }

  const validCapital = CURRENCIES.every((currency) => {
    return (
      typeof data.capital[currency] === "number" &&
      Number.isFinite(data.capital[currency]) &&
      data.capital[currency] >= 0
    );
  });

  const validOperations = data.operations.every((operation) => {
    return (
      operation &&
      typeof operation.id === "string" &&
      OPERATION_TYPES.includes(operation.type) &&
      CURRENCIES.includes(operation.currency) &&
      typeof operation.amount === "number" &&
      Number.isFinite(operation.amount) &&
      operation.amount > 0 &&
      typeof operation.date === "string" &&
      typeof operation.description === "string"
    );
  });

  return validCapital && validOperations;
}

function readState() {
  const savedData = localStorage.getItem(STORAGE_KEY);

  if (savedData === null) {
    return createEmptyState();
  }

  const parsedData = JSON.parse(savedData);

  if (!isValidState(parsedData)) {
    throw new Error("Les données enregistrées ne sont pas valides.");
  }

  return parsedData;
}

function showMessage(message, isError) {
  formMessage.textContent = message;
  formMessage.style.color = isError ? "#c0394b" : "#14804a";
}

function saveState(nextState) {
  if (!storageReady) {
    showMessage(
      "Les données précédentes n’ont pas pu être lues. Recharge la page avant de continuer.",
      true
    );
    return false;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch (error) {
    console.error("Erreur lors de l’enregistrement des données :", error);
    showMessage(
      "L’enregistrement a échoué. Vérifie l’espace disponible dans ton navigateur.",
      true
    );
    return false;
  }

  state = nextState;
  renderDashboard();
  return true;
}

function formatAmount(amount) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2
  }).format(amount);
}

function getOperationEffect(operation) {
  if (
    operation.type === "entree" ||
    operation.type === "benefice" ||
    operation.type === "interet"
  ) {
    return operation.amount;
  }

  return -operation.amount;
}

function calculateTotals(currency) {
  const totals = {
    entree: 0,
    sortie: 0,
    depense: 0,
    benefice: 0,
    perte: 0,
    interet: 0
  };

  state.operations.forEach((operation) => {
    if (operation.currency === currency) {
      totals[operation.type] += operation.amount;
    }
  });

  const balance =
    state.capital[currency] +
    state.operations
      .filter((operation) => operation.currency === currency)
      .reduce((sum, operation) => sum + getOperationEffect(operation), 0);

  const outflow = totals.sortie + totals.depense + totals.perte;

  return {
    ...totals,
    outflow,
    balance
  };
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function renderDashboard() {
  const fc = calculateTotals("FC");
  const usd = calculateTotals("USD");

  balanceElements.FC.textContent = `${formatAmount(fc.balance)} FC`;
  balanceElements.USD.textContent = `${formatAmount(usd.balance)} USD`;

  setText("income-fc", formatAmount(fc.entree));
  setText("income-usd", formatAmount(usd.entree));

  setText("outflow-fc", formatAmount(fc.outflow));
  setText("outflow-usd", formatAmount(usd.outflow));

  setText("expenses-fc", formatAmount(fc.depense));
  setText("expenses-usd", formatAmount(usd.depense));

  setText("profits-fc", formatAmount(fc.benefice));
  setText("profits-usd", formatAmount(usd.benefice));

  setText("losses-fc", formatAmount(fc.perte));
  setText("losses-usd", formatAmount(usd.perte));

  setText("interest-fc", formatAmount(fc.interet));
  setText("interest-usd", formatAmount(usd.interet));

  setText("remaining-fc", formatAmount(fc.balance));
  setText("remaining-usd", formatAmount(usd.balance));

  document.getElementById("starting-capital-fc").value = state.capital.FC;
  document.getElementById("starting-capital-usd").value = state.capital.USD;

  renderOperations();
}

function createCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

function renderOperations() {
  operationsList.replaceChildren();

  if (state.operations.length === 0) {
    operationsList.appendChild(emptyHistoryRow);
    return;
  }

  const sortedOperations = [...state.operations].sort((first, second) => {
    return second.date.localeCompare(first.date);
  });

  sortedOperations.forEach((operation) => {
    const row = document.createElement("tr");

    row.appendChild(createCell(operation.date));
    row.appendChild(createCell(TYPE_LABELS[operation.type]));
    row.appendChild(createCell(operation.description));
    row.appendChild(createCell(formatAmount(operation.amount)));
    row.appendChild(createCell(operation.currency));

    const actionsCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Modifier";
    editButton.dataset.action = "edit";
    editButton.dataset.id = operation.id;
    editButton.setAttribute(
      "aria-label",
      `Modifier l’opération : ${operation.description}`
    );

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Supprimer";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = operation.id;
    deleteButton.setAttribute(
      "aria-label",
      `Supprimer l’opération : ${operation.description}`
    );

    actionsCell.append(editButton, deleteButton);
    row.appendChild(actionsCell);
    operationsList.appendChild(row);
  });
}

function createOperationId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function resetOperationForm() {
  operationForm.reset();
  document.getElementById("operation-id").value = "";
  document.getElementById("operation-date").value = getTodayDate();
  saveOperationButton.textContent = "Enregistrer l’opération";
  cancelEditButton.hidden = true;
}

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

capitalForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const fcInput = document.getElementById("starting-capital-fc").value;
  const usdInput = document.getElementById("starting-capital-usd").value;
  const capitalFc = fcInput === "" ? 0 : Number(fcInput);
  const capitalUsd = usdInput === "" ? 0 : Number(usdInput);

  if (
    !Number.isFinite(capitalFc) ||
    !Number.isFinite(capitalUsd) ||
    capitalFc < 0 ||
    capitalUsd < 0
  ) {
    showMessage("Saisis un capital valide, égal ou supérieur à zéro.", true);
    return;
  }

  const nextState = {
    ...state,
    capital: {
      FC: capitalFc,
      USD: capitalUsd
    }
  };

  if (saveState(nextState)) {
    showMessage("Capital de départ enregistré.", false);
  }
});

operationForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const operationId = document.getElementById("operation-id").value;
  const type = document.getElementById("operation-type").value;
  const currency = document.getElementById("operation-currency").value;
  const amount = Number(document.getElementById("operation-amount").value);
  const date = document.getElementById("operation-date").value;
  const description = document
    .getElementById("operation-description")
    .value.trim();

  if (
    !OPERATION_TYPES.includes(type) ||
    !CURRENCIES.includes(currency) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !date ||
    !description
  ) {
    showMessage("Vérifie les informations de l’opération.", true);
    return;
  }

  const operation = {
    id: operationId || createOperationId(),
    type,
    currency,
    amount,
    date,
    description
  };

  const operations = operationId
    ? state.operations.map((existingOperation) => {
        return existingOperation.id === operationId
          ? operation
          : existingOperation;
      })
    : [...state.operations, operation];

  if (saveState({ ...state, operations })) {
    showMessage(
      operationId ? "Opération modifiée." : "Opération enregistrée.",
      false
    );
    resetOperationForm();
  }
});

operationsList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");

  if (!button) {
    return;
  }

  const operation = state.operations.find((item) => {
    return item.id === button.dataset.id;
  });

  if (!operation) {
    showMessage("Cette opération est introuvable.", true);
    return;
  }

  if (button.dataset.action === "edit") {
    document.getElementById("operation-id").value = operation.id;
    document.getElementById("operation-type").value = operation.type;
    document.getElementById("operation-currency").value = operation.currency;
    document.getElementById("operation-amount").value = operation.amount;
    document.getElementById("operation-date").value = operation.date;
    document.getElementById("operation-description").value =
      operation.description;

    saveOperationButton.textContent = "Enregistrer les modifications";
    cancelEditButton.hidden = false;
    showMessage("Modifie les champs, puis enregistre.", false);

    document
      .getElementById("nouvelle-operation")
      .scrollIntoView({ behavior: "smooth" });

    return;
  }

  if (
    button.dataset.action === "delete" &&
    window.confirm("Veux-tu vraiment supprimer cette opération ?")
  ) {
    const operations = state.operations.filter((item) => {
      return item.id !== operation.id;
    });

    if (saveState({ ...state, operations })) {
      showMessage("Opération supprimée.", false);
    }
  }
});

cancelEditButton.addEventListener("click", () => {
  resetOperationForm();
  showMessage("Modification annulée.", false);
});

document.getElementById("operation-date").value = getTodayDate();

try {
  state = readState();
  renderDashboard();
} catch (error) {
  console.error("Impossible de lire les données enregistrées :", error);
  storageReady = false;
  state = createEmptyState();
  renderDashboard();
  showMessage(
    "Les données enregistrées sont illisibles. Recharge la page et vérifie le stockage du navigateur avant de continuer.",
    true
  );
}