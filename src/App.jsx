import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const supabase = createClient("https://gzkajkqyaimclijzmtcx.supabase.co",
"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd6a2Fqa3F5YWltY2xpanptdGN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM4NDc3MjksImV4cCI6MjA4OTQyMzcyOX0.pNFUKukwRH53G4NJCJnITdiVZiuM9M3vcTCQom9dpp4"
);

const tiposServico = [
  { nome: "Boca de Lobo", cor: "blue", unidade: "un", opcoes: ["Manual", "Hidrojateamento"] },
  { nome: "Galeria", cor: "green", unidade: "m", opcoes: ["Manual", "Hidrojateamento"] },
  { nome: "Ramais", cor: "orange", unidade: "m", opcoes: ["Manual", "Hidrojateamento"] },
  { nome: "Poço de Visita", cor: "purple", unidade: "un", opcoes: ["Manual", "Hidrojateamento"] },
  { nome: "Canaletas", cor: "red", unidade: "m", opcoes: ["Manual", "Hidrojateamento"] },
  { nome: "Desassoreamento de Canal", cor: "black", unidade: "ton", opcoes: ["Mecanizado", "Manual"] },
  { nome: "Transporte de Areia de Praia", cor: "gold", unidade: "m³", opcoes: ["Mecanizado"] },
  { nome: "Limpeza de Canais Abertos", cor: "cyan", unidade: "m", opcoes: ["Mecanizado", "Manual"] },
  { nome: "Limpeza de Canais Fechados", cor: "brown", unidade: "m", opcoes: ["Mecanizado", "Manual"] },
  { nome: "Limpeza de Escadas Hidráulicas", cor: "pink", unidade: "un", opcoes: ["Manual"] }
];

const getIcon = (color) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${color}.png`,
  shadowUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

export default function SistemaFinal() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");

  const [dados, setDados] = useState([]);
  const [tipo, setTipo] = useState("");
  const [modo, setModo] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [local, setLocal] = useState(null);
  const [endereco, setEndereco] = useState("");

  useEffect(() => {
    let mounted = true;

    const initUser = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!mounted) return;
      if (error) console.error(error);
      setUser(data?.user || null);
      setLoadingUser(false);
    };

    initUser();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const login = async () => {
    const recuperarSenha = async () => { 
      if (!email) {
        alert("Digite seu email primeiro");
        return;
      }

      const { error } = await supebase.auth.restPasswordForEmail(email,{
        redirectiTo: window.location.origin.windows
      });

      if (error) {
       alert(error.message);
      } else {
       alert ("Email de Recuperação Enviado!");
      }
    };

    setUser(data.user);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const usarGPS = () => {
    if (!navigator.geolocation) {
      alert("GPS não suportado");
      return;
    }

    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setLocal({ lat, lng });

      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await res.json();
        setEndereco(data.display_name || "Endereço não encontrado");
      } catch {
        setEndereco("Erro ao buscar endereço");
      }
    });
  };

  const carregar = async () => {
    if (!user?.id) return;

    const { data, error } = await supabase
      .from("medicoes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }

    setDados(data || []);
  };

  useEffect(() => {
    if (user?.id) carregar();
  }, [user]);

  const salvar = async () => {
    if (!user?.id) {
      alert("Usuário não autenticado");
      return;
    }

   if (!tipo || !quantidade) {
  alert("Preencha tipo e quantidade");
  return;
}

    const tipoSel = tiposServico.find(t => t.nome === tipo);

    const payload = {
      tipo,
      modo: modo || null,
      quantidade: Number(quantidade),
      unidade: tipoSel?.unidade || null,
      latitude: local?.lat || null,
      longitude: local?.lng || null,
      endereco: endereco || null,
      cor: tipoSel?.cor || "blue",
      user_id: user.id
    };

    const { error } = await supabase.from("medicoes").insert([payload]);

    if (error) {
      alert(error.message);
      return;
    }

    await carregar();

    setTipo("");
    setModo("");
    setQuantidade("");
    setLocal(null);
    setEndereco("");
  };

  const resumoPorTipo = () => {
    const resumo = {};
    dados.forEach(d => {
      if (!d.tipo) return;
      resumo[d.tipo] = (resumo[d.tipo] || 0) + Number(d.quantidade || 0);
    });
    return resumo;
  };

  const gerarPDF = () => {
    const resumo = resumoPorTipo();

    const w = window.open("", "", "width=900,height=700");
    if (!w) return;

    w.document.write(`
      <html>
      <head>
        <title>Relatório Oficial</title>
        <style>
          body{font-family:Arial;padding:30px}
          h1{text-align:center}
          .header{display:flex;justify-content:space-between}
          table{width:100%;border-collapse:collapse}
          td,th{border:1px solid #000;padding:5px}
        </style>
      </head>
      <body>
        <div class="header">
          <div><strong>EMPRESA</strong></div>
          <div><strong>PREFEITURA</strong></div>
        </div>
        <h1>RELATÓRIO DE DRENAGEM</h1>

        <h3>Resumo</h3>
        <table>
          <tr><th>Serviço</th><th>Total</th></tr>
          ${Object.keys(resumo).map(t => `<tr><td>${t}</td><td>${resumo[t]}</td></tr>`).join("")}
        </table>

        <h3>Registros</h3>
        <table>
          <tr><th>Serviço</th><th>Modo</th><th>Qtd</th><th>Endereço</th></tr>
          ${dados.map(d => `<tr><td>${d.tipo}</td><td>${d.modo || '-'} </td><td>${d.quantidade}</td><td>${d.endereco || '-'}</td></tr>`).join("")}
        </table>

        <p>Responsável: __________________</p>
      </body>
      </html>
    `);
    w.document.close();
    w.print();
  };

  if (loadingUser) {
    return <div style={{ padding: 20 }}>Carregando...</div>;
  }

  if (!user) {
    return (
      <div style={{ padding: 20 }}>
        <h2>Login</h2>

        <input 
          placeholder="Email" 
          onChange={e => setEmail(e.target.value)} 
        />
        <input 
          type="password" 
          placeholder="Senha" 
          onChange={e => setSenha(e.target.value)} 
        />

        <button onClick={login}>Entrar</button>

        <br /><br />

        <button 
          onClick={recuperarSenha} 
          style={{ 
            background: "transparent", 
            border: "none", 
            color: "blue", 
            cursor: "pointer" 
          }}
        >
          Esqueci minha senha
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Sistema de Drenagem</h1>
      <button onClick={logout}>Sair</button>

      <h3>Registrar Serviço</h3>

      <select value={tipo} onChange={e => { setTipo(e.target.value); setModo(""); }}>
        <option value="">Tipo</option>
        {tiposServico.map((t, i) => (
          <option key={i} value={t.nome}>{t.nome}</option>
        ))}
      </select>

      {tipo && (() => {
        const tipoSel = tiposServico.find(t => t.nome === tipo);
        if (!tipoSel?.opcoes) return null;
        return (
          <select value={modo} onChange={e => setModo(e.target.value)}>
            <option value="">Modo</option>
            {tipoSel.opcoes.map((op, i) => (
              <option key={i} value={op}>{op}</option>
            ))}
          </select>
        );
      })()}

      <input
        type="number"
        placeholder="Quantidade"
        value={quantidade}
        onChange={e => setQuantidade(e.target.value)}
        min="0"
        step="0.01"
      />

      <input
       type="text"
       placeholder="Digite o endereço"
       value={endereco}
       onChange={e => setEndereco(e.target.value)}
      />
      
      <button onClick={usarGPS}>Usar GPS</button>
      {endereco && <p>{endereco}</p>}

      <button onClick={salvar}>Salvar</button>

      <h3>Mapa</h3>
      <MapContainer center={[-23.96, -46.33]} zoom={13} style={{ height: 300 }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {dados.map((d, i) => (
          d.latitude && d.longitude && (
            <Marker key={i} position={[d.latitude, d.longitude]} icon={getIcon(d.cor)}>
              <Popup>{d.tipo}<br />{d.endereco}</Popup>
            </Marker>
          )
        ))}
      </MapContainer>

      <h3>Registros</h3>
      <ul>
        {dados.map((d, i) => (
          <li key={i}>{d.tipo} ({d.modo || '-'}) - {d.quantidade} {d.unidade || ''} - {d.endereco || '-'}</li>
        ))}
      </ul>

      <button onClick={gerarPDF}>Gerar PDF Oficial</button>
    </div>
  );
}