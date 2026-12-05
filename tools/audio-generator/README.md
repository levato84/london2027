# Gerador de Áudio em Lote · Kokoro PT-BR

Ferramenta offline / para notebook (Google Colab ou ambiente Python local) para gerar arquivos `.wav` independentes das narrações dos 10 walking tours em Londres.

> **Importante:** o modelo TTS não é empacotado no bundle enviado ao navegador e não utiliza APIs pagas, chaves secretas nem chamadas em tempo real.

## Como funciona

1. Lê diretamente os dados do projeto em `/content/`:
   - `content/index.json`
   - `content/london-tours-*.json`
   - `content/audio-narrations.json` (aplicando as 23 narrações atualizadas e mantendo as 17 paradas originais onde a associação do `.docx` ficou pendente)
2. Carrega o modelo `Kokoro` (`KPipeline(lang_code="p")` para Português Brasileiro, padrão de voz `pf_dora`, `24000` Hz) **uma única vez**.
3. Gera um arquivo `.wav` independente por parada em `public/audio/tours/tour-XX-stop-YY.wav`.
4. Atualiza `public/audio/tours/audio-index.json` com:
   - Mapeamento `tour_id::stop_id` → arquivo WAV, duração real em segundos, voz e origem do texto;
   - Hash SHA-256 (`lang_code|voice|speed|text`) para **pular** paradas cujo texto não mudou e **regerar** automaticamente as que mudaram;
   - Sinalização `needs_review_under_60s: true` para qualquer arquivo com menos de 60 segundos (sem repetir texto nem inserir pausas artificiais).
5. Salva falhas individuais em `public/audio/tours/audio-errors.json` para reprocessamento seletivo via `--only-errors`.

## Execução local

### 1. Pré-requisitos de sistema
Instale `espeak-ng` (usado pelo pipeline fonético do Kokoro):
```bash
# Ubuntu / Debian / Colab
sudo apt-get update && sudo apt-get install -y espeak-ng
```

### 2. Dependências Python
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r tools/audio-generator/requirements.txt
```

### 3. Comandos principais
```bash
# Validar todas as 40 paradas, nomes de saída e hashes sem gerar áudio
python3 tools/audio-generator/generate_narrations.py --dry-run

# Gerar todas as narrações pendentes/alteradas (voz padrão: pf_dora)
python3 tools/audio-generator/generate_narrations.py

# Usar outra voz PT-BR (pf_dora, pm_alex, pm_santa)
python3 tools/audio-generator/generate_narrations.py --voice pm_alex

# Reprocessar apenas paradas que falharam na execução anterior
python3 tools/audio-generator/generate_narrations.py --only-errors

# Regerar apenas um tour específico
python3 tools/audio-generator/generate_narrations.py --tour-id london-01-east-end --force
```

## Execução em Notebook (Google Colab / Jupyter)

Abra `tools/audio-generator/generate_narrations.ipynb` e execute as células em ordem. Ao final, copie `public/audio/tours/*.wav`, `public/audio/tours/audio-index.json` e `public/audio/tours/audio-errors.json` para o repositório antes do `npm run build`.
