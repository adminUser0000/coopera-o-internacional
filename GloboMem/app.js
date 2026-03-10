// Inicializar mapa com estilo personalizado
const map = L.map("map").setView([20, 0], 2);

// Camada de mapa com estilo mais clean
L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 18
}).addTo(map);

// Ícone personalizado para marcadores
const universityIcon = L.divIcon({
    className: 'custom-marker',
    html: '<i class="fas fa-university" style="color: #C41E3A; font-size: 24px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);"></i>',
    iconSize: [30, 30],
    iconAnchor: [15, 30]
});

// Elementos DOM
const countrySelect = document.getElementById("countrySelect");
const agreementsDiv = document.getElementById("agreements");
const searchInput = document.getElementById("searchInput");

// Estado da aplicação
let currentSearch = '';
let selectedCountry = null;
let currentTipoFilter = 'todos';
let resultadosEncontrados = 0;

// Atualizar estatísticas do header
document.getElementById('totalPaises').textContent = totalPaises;
document.getElementById('totalMemorandos').textContent = totalMemorandos;
document.getElementById('totalInstituicoes').textContent = totalInstituicoes;

// Função para formatar data
function formatarData(dataStr) {
    if (!dataStr || dataStr === 'NS') return 'Não especificada';
    try {
        const data = new Date(dataStr);
        if (isNaN(data.getTime())) return dataStr;
        return data.toLocaleDateString('pt-PT', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return dataStr;
    }
}

// Função para criar os badges de tipo
function getTipoBadge(tipo) {
    const tipos = {
        academico: { nome: 'Académico', classe: 'academico-badge' },
        financeiro: { nome: 'Financeiro', classe: 'financeiro-badge' },
        governamental: { nome: 'Governamental', classe: 'governamental-badge' },
        empresarial: { nome: 'Empresarial', classe: 'empresarial-badge' },
        saude: { nome: 'Saúde', classe: 'saude-badge' },
        cultural: { nome: 'Cultural', classe: 'cultural-badge' },
        outro: { nome: 'Outro', classe: 'outro-badge' }
    };
    
    const info = tipos[tipo] || tipos.outro;
    return `<span class="tipo-badge ${info.classe}">${info.nome}</span>`;
}

// Função para popular o seletor de países
function populateCountrySelect() {
    let options = '<option value="">-- Escolha um país --</option>';
    
    // Ordenar países alfabeticamente
    const paisesOrdenados = [...memorandos].sort((a, b) => a.pais.localeCompare(b.pais));
    
    paisesOrdenados.forEach(pais => {
        const acordoCount = pais.acordos.length;
        const selected = selectedCountry?.pais === pais.pais ? 'selected' : '';
        options += `<option value="${pais.pais}" ${selected}>${pais.pais} (${acordoCount} memorandos)</option>`;
    });
    
    countrySelect.innerHTML = options;
}

// Event listener para o seletor de países
countrySelect.addEventListener("change", (e) => {
    const paisNome = e.target.value;
    if (paisNome) {
        const pais = memorandos.find(p => p.pais === paisNome);
        if (pais) {
            selectedCountry = pais;
            mostrarPais(pais);
            map.setView([pais.lat, pais.lng], 5);
            
            // Abrir popup no mapa
            map.eachLayer((layer) => {
                if (layer instanceof L.Marker) {
                    const latLng = layer.getLatLng();
                    if (latLng.lat === pais.lat && latLng.lng === pais.lng) {
                        layer.openPopup();
                    }
                }
            });
        }
    }
});

// Função para renderizar os filtros de tipo
function renderTipoFilters() {
    const container = document.getElementById('tipoFilterTabs');
    if (!container) return;
    
    let html = `
        <button class="tipo-filter-tab active" data-tipo="todos">
            <i class="fas fa-globe"></i> Todos (${totalMemorandos})
        </button>
    `;
    
    Object.entries(tiposInstituicao).forEach(([key, value]) => {
        if (value.count > 0) {
            html += `
                <button class="tipo-filter-tab" data-tipo="${key}">
                    <i class="fas ${value.icon}"></i> ${value.nome} (${value.count})
                </button>
            `;
        }
    });
    
    container.innerHTML = html;
    
    // Adicionar event listeners
    document.querySelectorAll('.tipo-filter-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tipo-filter-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentTipoFilter = tab.dataset.tipo;
            
            // Se houver um país selecionado, atualiza a visualização
            if (selectedCountry) {
                mostrarPais(selectedCountry);
            } else {
                // Atualiza apenas a contagem
                const filtered = filterCountries();
                document.getElementById('resultCount').textContent = filtered.reduce((acc, pais) => acc + pais.acordos.length, 0);
            }
        });
    });
}

// Função para filtrar países baseado na pesquisa e tipo
function filterCountries() {
    let filtered = [...memorandos];
    
    // Filtro de pesquisa
    if (currentSearch) {
        filtered = filtered.filter(pais => 
            pais.pais.toLowerCase().includes(currentSearch.toLowerCase()) ||
            pais.acordos.some(a => 
                a.entidade.toLowerCase().includes(currentSearch.toLowerCase())
            )
        );
    }
    
    // Filtrar por tipo de instituição
    if (currentTipoFilter !== 'todos') {
        filtered = filtered.map(pais => ({
            ...pais,
            acordos: pais.acordos.filter(a => a.tipo_instituicao === currentTipoFilter)
        })).filter(pais => pais.acordos.length > 0);
    }
    
    return filtered;
}

// Função para mostrar acordos de um país
function mostrarPais(pais) {
    selectedCountry = pais;
    
    // Atualizar seletor
    populateCountrySelect();
    
    // Filtrar acordos baseado no tipo selecionado
    let acordosFiltrados = pais.acordos;
    if (currentTipoFilter !== 'todos') {
        acordosFiltrados = acordosFiltrados.filter(a => a.tipo_instituicao === currentTipoFilter);
    }
    
    // Filtrar por pesquisa
    if (currentSearch) {
        acordosFiltrados = acordosFiltrados.filter(a => 
            a.entidade.toLowerCase().includes(currentSearch.toLowerCase())
        );
    }
    
    // Atualizar contador
    resultadosEncontrados = acordosFiltrados.length;
    document.getElementById('resultCount').textContent = resultadosEncontrados;
    
    if (acordosFiltrados.length === 0) {
        agreementsDiv.innerHTML = `
            <div class="country-header">
                <span class="country-flag">📍</span>
                <h2>${pais.pais} <span style="font-size: 14px;">(${pais.continente})</span></h2>
            </div>
            <div class="no-results">
                <i class="fas fa-filter"></i>
                <p>Nenhum memorando encontrado com os filtros atuais</p>
            </div>
        `;
        return;
    }
    
    const agreementsHTML = `
        <div class="country-header">
            <span class="country-flag">📍</span>
            <h2>${pais.pais} <span style="font-size: 14px;">(${pais.continente})</span></h2>
        </div>
        ${acordosFiltrados.map(a => {
            return `
            <div class="agreement-card" id="acordo-${a.numero}">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span class="agreement-number">Memorando nº ${a.numero}</span>
                    ${getTipoBadge(a.tipo_instituicao)}
                </div>
                <h4>${a.entidade}</h4>
                <div class="agreement-detail">
                    <i class="fas fa-calendar"></i>
                    <span>Data do memorando: ${a.data !== 'NS' ? a.data : 'Não especificada'}</span>
                </div>
                <div class="agreement-detail">
                    <i class="fas fa-hourglass-half"></i>
                    <span>Duração: ${a.duracao}</span>
                </div>
                <div class="agreement-detail">
                    <i class="fas fa-sync-alt"></i>
                    <span>Renovação: ${a.tipo_renovacao !== 'NS' ? a.tipo_renovacao : 'Não especificada'}</span>
                </div>
                <div class="agreement-desc">
                    ${a.descricao}
                </div>
                
                <button class="ver-mais-btn" onclick="toggleDetalhes(${a.numero})">
                    <i class="fas fa-chevron-down"></i>
                    Ver mais detalhes
                </button>
                
                <div id="detalhes-${a.numero}" style="display: none; margin-top: 15px; padding-top: 15px; border-top: 2px dashed var(--border-color);">
                    <h5 style="color: var(--primary-blue); margin-bottom: 15px;">Detalhes da Assinatura</h5>
                    
                    <div class="agreement-detail">
                        <i class="fas fa-user-graduate"></i>
                        <div>
                            <strong>Assinante UNITIVA:</strong><br>
                            ${a.assinante_unitiva}
                        </div>
                    </div>
                    
                    <div class="agreement-detail">
                        <i class="fas fa-user-tie"></i>
                        <div>
                            <strong>Assinante Parceiro:</strong><br>
                            ${a.assinante_parceiro}
                        </div>
                    </div>
                    
                    <div class="agreement-detail">
                        <i class="fas fa-calendar-check"></i>
                        <div>
                            <strong>Data da Assinatura:</strong><br>
                            ${formatarData(a.data_assinatura)}
                        </div>
                    </div>
                </div>
            </div>
        `}).join('')}
    `;
    
    agreementsDiv.innerHTML = agreementsHTML;
}

// Função global para toggle dos detalhes
window.toggleDetalhes = function(numero) {
    const detalhesDiv = document.getElementById(`detalhes-${numero}`);
    const botao = document.querySelector(`#acordo-${numero} .ver-mais-btn`);
    
    if (detalhesDiv.style.display === 'none') {
        detalhesDiv.style.display = 'block';
        botao.innerHTML = '<i class="fas fa-chevron-up"></i> Ver menos detalhes';
    } else {
        detalhesDiv.style.display = 'none';
        botao.innerHTML = '<i class="fas fa-chevron-down"></i> Ver mais detalhes';
    }
};

// Criar marcadores no mapa
memorandos.forEach(pais => {
    const marker = L.marker([pais.lat, pais.lng], { icon: universityIcon }).addTo(map);
    
    // Contar tipos de instituição para este país
    const tiposCount = {};
    pais.acordos.forEach(a => {
        tiposCount[a.tipo_instituicao] = (tiposCount[a.tipo_instituicao] || 0) + 1;
    });
    
    const tiposList = Object.entries(tiposCount)
        .map(([tipo, count]) => `${tiposInstituicao[tipo]?.nome || tipo}: ${count}`)
        .join('<br>');
    
    marker.bindPopup(`
        <div style="text-align: center; min-width: 200px;">
            <h3 style="color: #002147; margin: 5px 0;">${pais.pais}</h3>
            <p style="margin: 5px 0; color: #C41E3A; font-weight: bold;">
                ${pais.acordos.length} memorandos
            </p>
            <p style="margin: 5px 0; font-size: 12px; color: #718096;">
                ${pais.continente}
            </p>
            <hr style="margin: 10px 0; border-color: #e9ecef;">
            <div style="font-size: 11px; text-align: left;">
                <strong>Tipos:</strong><br>
                ${tiposList}
            </div>
            <button onclick="selecionarPais('${pais.pais}')" style="
                background: #002147;
                color: white;
                border: none;
                padding: 8px 15px;
                border-radius: 20px;
                margin-top: 10px;
                cursor: pointer;
                font-size: 12px;
                width: 100%;
            ">
                <i class="fas fa-eye"></i> Ver memorandos
            </button>
        </div>
    `);
    
    marker.on("click", () => {
        selectedCountry = pais;
        mostrarPais(pais);
        map.setView([pais.lat, pais.lng], 5);
    });
});

// Função global para selecionar país do popup
window.selecionarPais = function(paisNome) {
    const pais = memorandos.find(p => p.pais === paisNome);
    if (pais) {
        selectedCountry = pais;
        mostrarPais(pais);
        map.setView([pais.lat, pais.lng], 5);
    }
};

// Event listeners
searchInput.addEventListener("input", (e) => {
    currentSearch = e.target.value;
    if (selectedCountry) {
        mostrarPais(selectedCountry);
    } else {
        // Apenas atualiza a contagem se nenhum país estiver selecionado
        const filtered = filterCountries();
        document.getElementById('resultCount').textContent = filtered.reduce((acc, pais) => acc + pais.acordos.length, 0);
    }
});

// Inicializar
populateCountrySelect();
renderTipoFilters();

// Adicionar estilo para os marcadores personalizados
const style = document.createElement('style');
style.textContent = `
    .custom-marker {
        background: none;
        border: none;
    }
    .leaflet-popup-content {
        font-family: 'Segoe UI', sans-serif;
        min-width: 220px;
    }
    .leaflet-popup-content button:hover {
        background: #C41E3A !important;
    }
`;
document.head.appendChild(style);