// votacion.js (usa Firebase Modular SDK v10)

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  runTransaction,
  onSnapshot,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import Chart from "https://cdn.jsdelivr.net/npm/chart.js";

const firebaseConfig = {
  apiKey: "AIzaSyAuZKYBiZ0-dSbIjbMSoCMpiVL9pECxJyc",
  authDomain: "sistema-de-votacion-67240.firebaseapp.com",
  projectId: "sistema-de-votacion-67240",
  storageBucket: "sistema-de-votacion-67240.firebasestorage.app",
  messagingSenderId: "1014563631574",
  appId: "1:1014563631574:web:79e13de4a5032b0555f477",
  measurementId: "G-WB9H19GXLN",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

document.addEventListener("DOMContentLoaded", () => {
  const contenedor = document.getElementById("candidatas-votacion");
  const chartCanvas = document.getElementById("chartResultados");
  let chart;

  // Obtiene el votacionId activo (se debe guardar al crear encuesta)
  const votacionId = localStorage.getItem("votacionId");
  if (!votacionId) {
    alert("No se encontró ninguna encuesta para votar.");
    return;
  }

  // Clave para bloqueo de voto local
  const votadoKey = `votoEmitido_${votacionId}`;

  // Verifica si ya se votó en este dispositivo
  function yaVoto() {
    return localStorage.getItem(votadoKey) === "true";
  }

  // Guarda que ya votó en localStorage
  function registrarVotoLocal() {
    localStorage.setItem(votadoKey, "true");
  }

  // Muestra las candidatas y votos
  function mostrarElementos(encuesta) {
    contenedor.innerHTML = "";
    const yaVotoUsuario = yaVoto();

    // Ordenar alfabéticamente por nombre
    encuesta.elementos.sort((a, b) =>
      (a.nombre || "").localeCompare(b.nombre || "")
    );

    encuesta.elementos.forEach((elemento) => {
      const card = document.createElement("div");
      card.classList.add("candidata-card");

      card.innerHTML = `
        <img src="${elemento.foto || "user.png"}" alt="Foto" class="foto-candidata" />
        <h3>${elemento.nombre}</h3>
        <p>${elemento.facultad || ""}</p>
        <p><strong>Votos:</strong> ${elemento.votos || 0}</p>
        <button class="votar-btn" ${yaVotoUsuario ? "disabled" : ""}>Votar</button>
      `;

      if (!yaVotoUsuario) {
        card.querySelector("button").addEventListener("click", () =>
          votar(elemento.nombre)
        );
      }

      contenedor.appendChild(card);
    });
  }

  // Crea o actualiza la gráfica de resultados
  function actualizarGrafica(encuesta) {
    if (chart) chart.destroy();

    const labels = encuesta.elementos.map((el) => el.nombre);
    const votos = encuesta.elementos.map((el) => el.votos || 0);

    chart = new Chart(chartCanvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Votos",
            data: votos,
            backgroundColor: "rgba(255, 0, 0, 0.7)",
            borderWidth: 1,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: { enabled: true },
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 } },
        },
      },
    });
  }

  // Votar por candidata: incrementa votos en Firestore con transacción
  async function votar(nombreCandidata) {
    if (yaVoto()) {
      alert("Ya has votado. Solo se permite un voto por dispositivo.");
      return;
    }

    const encuestaRef = doc(db, "encuestas", votacionId);

    try {
      await runTransaction(db, async (transaction) => {
        const encuestaDoc = await transaction.get(encuestaRef);
        if (!encuestaDoc.exists()) throw "Encuesta no encontrada";

        const encuestaData = encuestaDoc.data();
        const elementos = encuestaData.elementos;
        const idx = elementos.findIndex((e) => e.nombre === nombreCandidata);
        if (idx < 0) throw "Candidata no encontrada";

        elementos[idx].votos = (elementos[idx].votos || 0) + 1;

        transaction.update(encuestaRef, { elementos });
      });

      registrarVotoLocal();
      alert(`¡Gracias por tu voto para ${nombreCandidata}!`);
    } catch (error) {
      console.error("Error al votar:", error);
      alert("Error al registrar el voto.");
    }
  }

  // Resetear votos (solo para pruebas o admin)
  async function resetearVotos() {
    if (!confirm("¿Seguro que quieres resetear los votos de esta encuesta?")) return;

    const encuestaRef = doc(db, "encuestas", votacionId);

    try {
      await runTransaction(db, async (transaction) => {
        const encuestaDoc = await transaction.get(encuestaRef);
        if (!encuestaDoc.exists()) throw "Encuesta no encontrada";

        const elementos = encuestaDoc.data().elementos.map((el) => ({
          ...el,
          votos: 0,
        }));

        transaction.update(encuestaRef, { elementos });
      });

      localStorage.removeItem(votadoKey);
      alert("Los votos han sido reiniciados. Ahora puedes votar nuevamente.");
    } catch (error) {
      console.error("Error al resetear votos:", error);
      alert("Error al resetear votos.");
    }
  }

  // Listener en tiempo real para actualizar UI con cambios en Firestore
  const encuestaRef = doc(db, "encuestas", votacionId);

  onSnapshot(encuestaRef, (docSnap) => {
    if (!docSnap.exists()) {
      alert("Encuesta eliminada o no existe.");
      return;
    }
    const encuestaData = docSnap.data();
    mostrarElementos(encuestaData);
    actualizarGrafica(encuestaData);
  });

  // Botón reset debe estar en el HTML y tener id="btnReset"
  const btnReset = document.getElementById("btnReset");
  if (btnReset) {
    btnReset.addEventListener("click", resetearVotos);
  }
});
