
import React, { useState, useEffect, useRef } from 'react';
import { Camera, Send, FileText, BarChart3, Lock, LogOut, ArrowLeft, Printer, CheckCircle, ShieldAlert, X, Plus, Trash2 } from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc } from 'firebase/firestore';

// --- CONFIGURACIÓN DE FIREBASE ---
const fallbackConfig = {  apiKey: "AIzaSyB6r416NOlTEj3UAHzeUX5_7_cB4fT1rTA",
  authDomain: "icsac-ssoma-reporte.firebaseapp.com",
  projectId: "icsac-ssoma-reporte",
  storageBucket: "icsac-ssoma-reporte.firebasestorage.app",
  messagingSenderId: "850040988450",
  appId: "1:850040988450:web:dfe354d0048356ca563b7b"
}

// Evitar que Firebase intente inicializarse múltiples veces (Hot-Reload)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'ssoma-app-default';

// Estilos CSS para la impresión en PDF
const printStyles = `
  @media print {
    body * { visibility: hidden; }
    #printable-report, #printable-report * { visibility: visible; }
    #printable-report { position: absolute; left: 0; top: 0; width: 100%; padding: 0; margin: 0; }
    .no-print { display: none !important; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  }
`;

export default function App() {
  const [user, setUser] = useState(null);
  const [currentView, setCurrentView] = useState('form'); 
  const [reports, setReports] = useState([]);
  const [lastSubmittedReport, setLastSubmittedReport] = useState(null);
  
  // 1. Inicialización de Firebase Auth
useEffect(() => {
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (error) {
        console.error("Error en autenticación:", error);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    // Inyectar estilos de impresión
    const styleSheet = document.createElement("style");
    styleSheet.innerText = printStyles;
    document.head.appendChild(styleSheet);

    return () => {
      unsubscribe();
      document.head.removeChild(styleSheet);
    };
  }, []);

  // 2. Suscripción a los datos de Firestore (Protegido por Auth)
  useEffect(() => {
    if (!user) return;

    const reportsRef = collection(db, 'ssoma_reports');
    
    const unsubscribe = onSnapshot(reportsRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      // Ordenar por fecha de creación (más recientes primero)
      data.sort((a, b) => b.createdAt - a.createdAt);
      setReports(data);
    }, (error) => {
      console.error("Error al obtener reportes:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const navigateTo = (view) => {
    setCurrentView(view);
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <nav className="bg-slate-900 text-white shadow-md p-4 flex justify-between items-center no-print">
        <div className="flex items-center gap-2 font-bold text-xl cursor-pointer" onClick={() => navigateTo('form')}>
          <ShieldAlert className="text-yellow-400" />
          <span>SSOMA Report</span>
        </div>
        <button 
          onClick={() => navigateTo(currentView === 'dashboard' ? 'form' : 'login')}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded text-sm transition-colors"
        >
          {currentView === 'dashboard' ? (
            <><LogOut size={16} /> Salir del Panel</>
          ) : (
            <><BarChart3 size={16} /> Dashboard</>
          )}
        </button>
      </nav>

      <main className="container mx-auto p-4 max-w-4xl">
        {currentView === 'form' && (
          <ReportForm 
            user={user} 
            onSuccess={(reportData) => {
              setLastSubmittedReport(reportData);
              navigateTo('success');
            }} 
          />
        )}
        
        {currentView === 'success' && (
          <ReportSuccess 
            report={lastSubmittedReport} 
            onNew={() => navigateTo('form')} 
          />
        )}
        
        {currentView === 'login' && (
          <AdminLogin onLogin={() => navigateTo('dashboard')} onBack={() => navigateTo('form')} />
        )}
        
        {currentView === 'dashboard' && (
          <Dashboard reports={reports} onBack={() => navigateTo('form')} />
        )}
      </main>
    </div>
  );
}

// ==========================================
// COMPONENTE: FORMULARIO DE REPORTE
// ==========================================
function ReportForm({ user, onSuccess }) {
  const actosOptions = [
    "Manejo de equipos /vehículos sin autorización",
    "Manejo de equipos móviles a velocidad inadecuada",
    "Uso de equipos / herramientas defectuosos",
    "Desactivar / retirar dispositivos / guardas de seguridad",
    "Usar inadecuadamente / no uso de EPP",
    "Manipulacion/almacenamiento de carga inadecuada",
    "Dar servicio / Intervenir equipos en funcionamiento",
    "Juguetear o bromear en el trabajo",
    "No señalizar / delimitar el lugar de trabajo",
    "Utilizar el celular en horario de trabajo"
  ];

  const condicionesOptions = [
    "Guardas o barreras de seguridad inadecuadas",
    "EPP incorrecto o inadecuado",
    "Equipos / máquinas / herramientas defectuosos",
    "Señalización / Sistema de advertencia inadecuado",
    "Falta de orden y limpieza / desorden",
    "Niveles de ruido excesivo",
    "Presencia de material particulado en el ambiente"
  ];

  const [formData, setFormData] = useState({
    observador: '',
    tipoOcurrencia: 'Acto Subestándar',
    detalleOcurrencia: '',
    otraOcurrencia: '',
    personalObservado: '',
    fecha: new Date().toISOString().split('T')[0],
    jefeSupervisor: '',
    hora: new Date().toTimeString().split(' ')[0].slice(0, 5),
    descripcion: '',
    accionesInmediatas: '',
    retroalimentacion: [] 
  });
  const [photo, setPhoto] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const newData = { ...prev, [name]: value };
      if (name === 'tipoOcurrencia') {
        newData.detalleOcurrencia = '';
        newData.otraOcurrencia = '';
      }
      return newData;
    });
    setErrorMsg(''); 
  };

  const handleAddRetro = () => {
    setFormData(prev => ({
      ...prev,
      retroalimentacion: [...prev.retroalimentacion, { id: Date.now(), nombres: '', dni: '', cargo: '' }]
    }));
  };

  const handleUpdateRetro = (id, field, value) => {
    setFormData(prev => ({
      ...prev,
      retroalimentacion: prev.retroalimentacion.map(r => r.id === id ? { ...r, [field]: value } : r)
    }));
  };

  const handleRemoveRetro = (id) => {
    setFormData(prev => ({
      ...prev,
      retroalimentacion: prev.retroalimentacion.filter(r => r.id !== id)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      setErrorMsg("Esperando conexión al servidor... Intente de nuevo en unos segundos.");
      return;
    }
    if (formData.detalleOcurrencia === 'Otras' && !formData.otraOcurrencia.trim()) {
      setErrorMsg("Por favor, especifique la ocurrencia en el campo 'Otras'.");
      return;
    }

    setIsSubmitting(true);
    try {
      const reportsRef = collection(db, 'ssoma_reports');
      const newReport = {
        ...formData,
        detalleFinal: formData.detalleOcurrencia === 'Otras' ? formData.otraOcurrencia : formData.detalleOcurrencia,
        photoBase64: photo,
        status: 'Pendiente',
        createdAt: Date.now(),
        userId: user.uid
      };
      
      const docRef = await addDoc(reportsRef, newReport);
      onSuccess({ id: docRef.id, ...newReport });
      
    } catch (error) {
      console.error("Error al guardar:", error);
      setErrorMsg("Error al enviar el reporte. Revise su conexión de red.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-slate-200">
      <div className="bg-blue-600 text-white p-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <FileText />
          REPORTE DE ACTOS Y CONDICIONES
        </h2>
        <p className="text-blue-100 mt-1 text-sm font-mono">RE-SST-084.1 | VER. 2</p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Observador:</label>
            <input type="text" name="observador" required value={formData.observador} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Tipo de Ocurrencia:</label>
            <div className="flex gap-4 mt-2 mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="tipoOcurrencia" value="Acto Subestándar" checked={formData.tipoOcurrencia === 'Acto Subestándar'} onChange={handleChange} className="w-4 h-4 text-blue-600" />
                <span>Acto Subestándar</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="tipoOcurrencia" value="Condición Subestándar" checked={formData.tipoOcurrencia === 'Condición Subestándar'} onChange={handleChange} className="w-4 h-4 text-blue-600" />
                <span>Condición Subestándar</span>
              </label>
            </div>

            <select name="detalleOcurrencia" value={formData.detalleOcurrencia} onChange={handleChange} required className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white mb-2">
              <option value="">Seleccione el detalle específico...</option>
              {(formData.tipoOcurrencia === 'Acto Subestándar' ? actosOptions : condicionesOptions).map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
              <option value="Otras">Otras (Especificar)</option>
            </select>

            {formData.detalleOcurrencia === 'Otras' && (
              <input type="text" name="otraOcurrencia" placeholder="Especifique el acto/condición..." value={formData.otraOcurrencia} onChange={handleChange} required className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Personal observado:</label>
            <input type="text" name="personalObservado" required value={formData.personalObservado} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Fecha:</label>
              <input type="date" name="fecha" required value={formData.fecha} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Hora:</label>
              <input type="time" name="hora" required value={formData.hora} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-slate-700 mb-1">Jefe / Supervisor inmediato:</label>
            <input type="text" name="jefeSupervisor" required value={formData.jefeSupervisor} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Descripción (Evidencia del Acto o Condición):</label>
            <textarea name="descripcion" required rows="3" value={formData.descripcion} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none resize-none"></textarea>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Evidencia Fotográfica (Opcional)</label>
            <CameraCapture photo={photo} setPhoto={setPhoto} />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Acciones inmediatas a tomar:</label>
          <textarea name="accionesInmediatas" required rows="3" value={formData.accionesInmediatas} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none resize-none"></textarea>
        </div>

        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
          <div className="flex justify-between items-center mb-4">
            <label className="block text-sm font-bold text-slate-700">Registro de Retroalimentación y/o Sensibilización:</label>
            <button type="button" onClick={handleAddRetro} className="text-sm bg-slate-800 text-white px-3 py-1.5 rounded flex items-center gap-1 hover:bg-slate-700">
              <Plus size={16} /> Añadir Persona
            </button>
          </div>
          
          {formData.retroalimentacion.length === 0 ? (
            <p className="text-sm text-slate-500 italic text-center py-2">Ningún registro añadido. Presiona "Añadir Persona".</p>
          ) : (
            <div className="space-y-3">
              {formData.retroalimentacion.map((persona, index) => (
                <div key={persona.id} className="flex flex-col sm:flex-row gap-2 items-start sm:items-center bg-white p-3 border border-slate-200 rounded">
                  <span className="font-bold text-slate-400 w-6">{index + 1}.</span>
                  <input type="text" placeholder="Nombres y Apellidos" value={persona.nombres} onChange={(e) => handleUpdateRetro(persona.id, 'nombres', e.target.value)} required className="flex-1 p-2 text-sm border border-slate-300 rounded w-full" />
                  <input type="text" placeholder="DNI" value={persona.dni} onChange={(e) => handleUpdateRetro(persona.id, 'dni', e.target.value)} required className="w-full sm:w-32 p-2 text-sm border border-slate-300 rounded" />
                  <input type="text" placeholder="Cargo" value={persona.cargo} onChange={(e) => handleUpdateRetro(persona.id, 'cargo', e.target.value)} required className="w-full sm:w-40 p-2 text-sm border border-slate-300 rounded" />
                  <button type="button" onClick={() => handleRemoveRetro(persona.id)} className="p-2 text-red-500 hover:bg-red-50 rounded w-full sm:w-auto flex justify-center">
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200">
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg flex items-start gap-2 text-sm font-medium">
              <ShieldAlert size={18} className="mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          <button 
            type="submit" 
            disabled={isSubmitting}
            className={`w-full flex justify-center items-center gap-2 text-white font-bold py-3 px-4 rounded-lg shadow-md transition-colors ${isSubmitting ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
          >
            {isSubmitting ? 'Enviando Reporte...' : <><Send size={20} /> Generar Reporte Oficial</>}
          </button>
        </div>
      </form>
    </div>
  );
}

// ==========================================
// COMPONENTE: CAPTURA DE CÁMARA
// ==========================================
function CameraCapture({ photo, setPhoto }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [camError, setCamError] = useState('');

  const startCamera = async () => {
    setCamError('');
    // Validar que el entorno soporte la cámara (Requiere HTTPS o Localhost, o permisos del iframe)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamError("Tu navegador o este entorno no soporta la cámara. Intenta subir desde un móvil real o en entorno seguro HTTPS.");
      return;
    }

    try {
      // Intento 1: Preferir cámara trasera (ideal), pero no forzarla
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: { ideal: 'environment' } } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setStream(mediaStream);
      setIsCameraActive(true);
    } catch (err) {
      console.warn("Cámara trasera no encontrada, intentando cámara general: ", err);
      try {
        // Intento 2: Cualquier cámara disponible (Resuelve el Error 9 en Laptops)
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ 
          video: true 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
        }
        setStream(fallbackStream);
        setIsCameraActive(true);
      } catch (fallbackErr) {
        console.error("Error definitivo accediendo a la cámara: ", fallbackErr);
        setCamError(`No se pudo acceder a la cámara: ${fallbackErr.name || fallbackErr.message}. Verifique los permisos.`);
      }
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  };

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      const maxWidth = 800;
      const scale = maxWidth / video.videoWidth;
      canvas.width = maxWidth;
      canvas.height = video.videoHeight * scale;
      
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const compressedImage = canvas.toDataURL('image/jpeg', 0.6);
      setPhoto(compressedImage);
      stopCamera();
    }
  };

  const retakePhoto = () => {
    setPhoto(null);
    startCamera();
  };

  useEffect(() => {
    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, [stream]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 800;
        const scale = maxWidth / img.width;
        canvas.width = maxWidth;
        canvas.height = img.height * scale;
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        const compressedImage = canvas.toDataURL('image/jpeg', 0.6);
        setPhoto(compressedImage);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center bg-slate-50 relative min-h-[200px]">
      {camError && <div className="absolute top-2 left-2 right-2 bg-red-100 text-red-600 p-2 rounded text-xs text-center border border-red-200 z-10">{camError}</div>}
      
      {!isCameraActive && !photo && (
        <div className="flex flex-col sm:flex-row items-center gap-8 mt-4">
          <button type="button" onClick={startCamera} className="flex flex-col items-center text-slate-500 hover:text-blue-600 transition-colors">
            <Camera size={48} className="mb-2" />
            <span className="font-medium text-sm">Usar Cámara</span>
          </button>
          
          <span className="text-slate-400 font-bold text-sm">O</span>

          <label className="flex flex-col items-center text-slate-500 hover:text-blue-600 transition-colors cursor-pointer">
            <FileText size={48} className="mb-2" />
            <span className="font-medium text-sm">Subir Archivo</span>
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>
      )}

      {isCameraActive && (
        <div className="w-full flex flex-col items-center">
          <video ref={videoRef} autoPlay playsInline className="w-full max-w-md rounded shadow-md bg-black" />
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex gap-4 mt-4">
            <button type="button" onClick={takePhoto} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-full shadow-md font-semibold">
              Capturar Foto
            </button>
            <button type="button" onClick={stopCamera} className="bg-slate-500 hover:bg-slate-600 text-white px-4 py-2 rounded-full shadow-md">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {photo && (
        <div className="w-full flex flex-col items-center">
          <img src={photo} alt="Evidencia" className="w-full max-w-md rounded shadow-md border border-slate-200" />
          <button type="button" onClick={retakePhoto} className="mt-4 flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium">
            <Camera size={18} /> Volver a tomar
          </button>
        </div>
      )}
    </div>
  );
}

// ==========================================
// COMPONENTE: VISTA DE ÉXITO Y PDF
// ==========================================
function ReportSuccess({ report, onNew }) {
  const [isSending, setIsSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(report?.status === 'Enviado a SSOMA');
  const [errorMsg, setErrorMsg] = useState('');

  if (!report) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleSendToSSOMA = async () => {
    setIsSending(true);
    setErrorMsg('');
    try {
      const docRef = doc(db, 'ssoma_reports', report.id);
      await updateDoc(docRef, { status: 'Enviado a SSOMA' });
      setSentSuccess(true);
      setTimeout(() => setIsSending(false), 800);
    } catch (error) {
      console.error("Error al enviar:", error);
      setErrorMsg("Hubo un problema al notificar a SSOMA. Verifique su conexión.");
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print bg-green-50 border-l-4 border-green-500 p-4 rounded shadow-sm flex items-start gap-3">
        <CheckCircle className="text-green-500 mt-0.5" />
        <div>
          <h3 className="font-bold text-green-800">¡Reporte Generado con Éxito!</h3>
          <p className="text-green-700 text-sm">Listo para exportar o notificar.</p>
        </div>
      </div>

      {errorMsg && (
        <div className="no-print bg-red-100 border-l-4 border-red-500 p-4 rounded text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      <div className="no-print flex flex-wrap gap-4">
        <button onClick={handlePrint} className="flex-1 bg-slate-800 hover:bg-slate-900 text-white py-3 px-4 rounded-lg flex justify-center items-center gap-2 shadow font-medium">
          <Printer size={20} />
          Descargar PDF Formal
        </button>
        
        <button 
          onClick={handleSendToSSOMA} 
          disabled={isSending || sentSuccess}
          className={`flex-1 py-3 px-4 rounded-lg flex justify-center items-center gap-2 shadow font-medium text-white transition-colors
            ${sentSuccess ? 'bg-green-600 cursor-default' : isSending ? 'bg-blue-400' : 'bg-blue-600 hover:bg-blue-700'}
          `}
        >
          {sentSuccess ? <><CheckCircle size={20} /> Notificado a SSOMA</> : 
           isSending ? 'Enviando...' : <><Send size={20} /> Enviar a Jefe (SSOMA)</>}
        </button>

        <button onClick={onNew} className="w-full sm:w-auto bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 py-3 px-6 rounded-lg flex justify-center items-center gap-2 shadow-sm font-medium">
          Nuevo Reporte
        </button>
      </div>

      <div id="printable-report" className="bg-white p-6 sm:p-10 text-black text-[13px] leading-tight" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <table className="w-full border-collapse border-2 border-black text-center mb-6 break-inside-avoid">
          <tbody>
            <tr>
              <td className="border-2 border-black w-[20%] p-2 font-bold flex items-center justify-center h-full min-h-[60px]">
                <ShieldAlert size={32} className="text-slate-700" />
              </td>
              <td className="border-2 border-black w-[55%] p-2 font-black text-lg uppercase">
                REPORTE DE ACTOS Y CONDICIONES
              </td>
              <td className="border-2 border-black w-[25%] p-0">
                <table className="w-full text-left text-[11px] h-full font-bold">
                  <tbody>
                    <tr><td className="border-b-2 border-black p-1.5">CÓDIGO: RE-SST-084.1</td></tr>
                    <tr><td className="border-b-2 border-black p-1.5">VERSIÓN: 2</td></tr>
                    <tr><td className="p-1.5">FECHA DE APROBACIÓN: 2024-02-20</td></tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>

        <table className="w-full border-collapse border border-black mb-6">
          <tbody>
            <tr>
              <td className="border border-black p-2 font-bold w-[25%] bg-slate-100">Observador:</td>
              <td className="border border-black p-2 w-[40%]">{report.observador}</td>
              <td className="border border-black p-2 font-bold w-[15%] bg-slate-100">Firma:</td>
              <td className="border border-black p-2 w-[20%]"></td> 
            </tr>
            <tr>
              <td className="border border-black p-2 font-bold bg-slate-100">Personal observado:</td>
              <td className="border border-black p-2">{report.personalObservado}</td>
              <td className="border border-black p-2 font-bold bg-slate-100">Fecha:</td>
              <td className="border border-black p-2">{report.fecha}</td>
            </tr>
            <tr>
              <td className="border border-black p-2 font-bold bg-slate-100">Jefe / Supervisor:</td>
              <td className="border border-black p-2">{report.jefeSupervisor}</td>
              <td className="border border-black p-2 font-bold bg-slate-100">Hora:</td>
              <td className="border border-black p-2">{report.hora}</td>
            </tr>
            <tr>
              <td className="border border-black p-2 font-bold bg-slate-100">Tipo de Ocurrencia:</td>
              <td colSpan="3" className="border border-black p-2">
                <div className="flex gap-8 mb-2">
                  <span>Acto Subestándar [ {report.tipoOcurrencia === 'Acto Subestándar' ? 'X' : ' '} ]</span>
                  <span>Condición Subestándar [ {report.tipoOcurrencia === 'Condición Subestándar' ? 'X' : ' '} ]</span>
                </div>
                <div className="text-[12px] font-medium bg-slate-50 p-1 border border-dashed border-slate-300">
                  <span className="font-bold underline">Detalle:</span> {report.detalleFinal}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="border border-black mb-6 p-2 h-auto min-h-[200px] break-inside-avoid">
          <p className="font-bold underline mb-2">Descripción de la Observación y Evidencia:</p>
          <p className="whitespace-pre-wrap mb-4 px-2">{report.descripcion}</p>
          {report.photoBase64 && (
            <div className="text-center mt-4">
              <img src={report.photoBase64} alt="Evidencia" className="max-h-[300px] object-contain mx-auto border border-slate-300" />
            </div>
          )}
        </div>

        <div className="border border-black mb-6 p-2 min-h-[80px] break-inside-avoid">
          <p className="font-bold underline mb-2">Acciones inmediatas a tomar:</p>
          <p className="whitespace-pre-wrap px-2">{report.accionesInmediatas}</p>
        </div>

        <div className="mb-6 break-inside-avoid">
          <p className="font-bold bg-slate-200 border border-black border-b-0 p-1 text-center">Registro de Retroalimentación y/o Sensibilizacion:</p>
          <table className="w-full border-collapse border border-black text-center text-[12px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black p-1 w-[5%]">N°</th>
                <th className="border border-black p-1 w-[35%]">Nombres y Apellidos</th>
                <th className="border border-black p-1 w-[20%]">DNI</th>
                <th className="border border-black p-1 w-[25%]">Cargo</th>
                <th className="border border-black p-1 w-[15%]">Firma</th>
              </tr>
            </thead>
            <tbody>
              {report.retroalimentacion && report.retroalimentacion.length > 0 ? (
                report.retroalimentacion.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-black p-1.5">{idx + 1}</td>
                    <td className="border border-black p-1.5">{p.nombres}</td>
                    <td className="border border-black p-1.5">{p.dni}</td>
                    <td className="border border-black p-1.5">{p.cargo}</td>
                    <td className="border border-black p-1.5"></td> 
                  </tr>
                ))
              ) : (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="border border-black p-3 text-transparent">.</td>
                    <td className="border border-black p-3"></td>
                    <td className="border border-black p-3"></td>
                    <td className="border border-black p-3"></td>
                    <td className="border border-black p-3"></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}

// ==========================================
// COMPONENTE: LOGIN PARA DASHBOARD
// ==========================================
function AdminLogin({ onLogin, onBack }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    if (password === 'admin123') {
      onLogin();
    } else {
      setError('Contraseña incorrecta. (Pista: usa admin123)');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-12 bg-white rounded-xl shadow-lg overflow-hidden border border-slate-200">
      <div className="bg-slate-800 text-white p-6 text-center">
        <Lock className="mx-auto mb-2 text-slate-300" size={32} />
        <h2 className="text-xl font-bold">Acceso a Dashboard SSOMA</h2>
        <p className="text-slate-400 text-sm mt-1">Solo personal autorizado</p>
      </div>
      <form onSubmit={handleLogin} className="p-6 space-y-4">
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded text-sm text-center border border-red-200">
            {error}
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña de Administrador</label>
          <input 
            type="password" 
            required 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-center text-lg tracking-widest" 
          />
        </div>
        <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded shadow transition-colors">
          Ingresar al Panel
        </button>
        <button type="button" onClick={onBack} className="w-full flex items-center justify-center gap-2 text-slate-500 hover:text-slate-800 py-2">
          <ArrowLeft size={16} /> Volver al Formulario
        </button>
      </form>
    </div>
  );
}

// ==========================================
// COMPONENTE: DASHBOARD SSOMA
// ==========================================
function Dashboard({ reports, onBack }) {
  const totalReports = reports.length;
  const actsCount = reports.filter(r => r.tipoOcurrencia === 'Acto Subestándar').length;
  const conditionsCount = reports.filter(r => r.tipoOcurrencia === 'Condición Subestándar').length;
  const pendingCount = reports.filter(r => r.status === 'Pendiente').length;
  
  const [selectedImage, setSelectedImage] = useState(null);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">Dashboard de Gestión</h2>
        <button onClick={onBack} className="text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1">
          <ArrowLeft size={18} /> Nuevo Reporte
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-center items-center">
          <p className="text-slate-500 text-sm font-medium">Total Reportes</p>
          <p className="text-3xl font-black text-slate-800">{totalReports}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-red-100 shadow-sm flex flex-col justify-center items-center">
          <p className="text-red-500 text-sm font-medium text-center">Actos Inseguros</p>
          <p className="text-3xl font-black text-red-600">{actsCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-orange-100 shadow-sm flex flex-col justify-center items-center">
          <p className="text-orange-500 text-sm font-medium text-center">Condiciones</p>
          <p className="text-3xl font-black text-orange-600">{conditionsCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-blue-100 shadow-sm flex flex-col justify-center items-center">
          <p className="text-blue-500 text-sm font-medium text-center">Pendientes</p>
          <p className="text-3xl font-black text-blue-600">{pendingCount}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">Últimos Reportes Registrados</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-xs">
              <tr>
                <th className="px-6 py-3">Fecha/Hora</th>
                <th className="px-6 py-3">Observador</th>
                <th className="px-6 py-3">Tipo</th>
                <th className="px-6 py-3">Personal Observado</th>
                <th className="px-6 py-3 text-center">Evidencia</th>
                <th className="px-6 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-400">
                    No hay reportes registrados aún.
                  </td>
                </tr>
              ) : (
                reports.map(report => (
                  <tr key={report.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">{report.fecha}</div>
                      <div className="text-xs text-slate-400">{report.hora}</div>
                    </td>
                    <td className="px-6 py-4 font-medium">{report.observador}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        report.tipoOcurrencia === 'Acto Subestándar' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
                      }`}>
                        {report.tipoOcurrencia}
                      </span>
                    </td>
                    <td className="px-6 py-4">{report.personalObservado}</td>
                    <td className="px-6 py-4 text-center">
                      {report.photoBase64 ? (
                        <button 
                          onClick={() => setSelectedImage(report.photoBase64)}
                          className="text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          Ver Foto
                        </button>
                      ) : (
                        <span className="text-slate-400 text-xs">Sin foto</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${
                        report.status === 'Pendiente' ? 'bg-slate-100 text-slate-600' : 'bg-green-100 text-green-700'
                      }`}>
                        {report.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedImage && (
        <div className="fixed inset-0 bg-slate-900/80 z-50 flex items-center justify-center p-4" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-white rounded-lg p-2" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => setSelectedImage(null)}
              className="absolute -top-4 -right-4 bg-red-500 text-white rounded-full p-2 hover:bg-red-600 shadow-lg"
            >
              <X size={20} />
            </button>
            <img src={selectedImage} alt="Evidencia Ampliada" className="w-full h-auto max-h-[80vh] object-contain rounded" />
          </div>
        </div>
      )}
    </div>
  );
}