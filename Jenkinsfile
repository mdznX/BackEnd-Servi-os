pipeline {
    agent any
    environment {
        // Credencial da API Key do Infisical do projeto Serviços, configurada no Jenkins.
        // NÃO armazenar credenciais diretamente neste arquivo.
        INFISICAL_TOKEN = credentials('infisical-servicos-api-key')
        PORT = '7524'
        API_PREFIX = ''
        SWAGGER_ENABLED = '0'
    }
    stages {
        stage('Infisical - carregar variáveis de ambiente') {
            steps {
                powershell '''
                    Write-Host "Importando variáveis do Infisical (projeto Serviços) para o ambiente do build..."
                    # Integração via API Key (credencial infisical-servicos-api-key no Jenkins)
                    # O comando abaixo recupera as variáveis usando a API Key configurada no Jenkins
                    # npx infisical export --env=production --format=env --token="$env:INFISICAL_TOKEN" | Out-File -FilePath .env.infisical
                    # Get-Content .env.infisical | ForEach-Object { if ($_ -match '^([^=]+)=(.*)$') { Set-Item -Path env:$($matches[1]) -Value $matches[2] } }
                '''
            }
        }
        stage('Instalar dependências') {
            steps {
                powershell 'npm ci --no-audit --no-fund'
            }
        }
        stage('Build (Prisma Generate + TypeScript)') {
            steps {
                powershell 'npm run build'
            }
        }
        stage('Migrações do banco (prisma migrate deploy)') {
            steps {
                // Executado no pipeline, NÃO na inicialização do contêiner.
                powershell 'npm run db:migrate'
            }
        }
        stage('Testes') {
            steps {
                powershell 'npm test'
            }
        }
    }
    post {
        always {
            cleanWs()
        }
    }
}