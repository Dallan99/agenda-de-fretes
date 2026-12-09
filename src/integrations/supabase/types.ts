export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      clientes: {
        Row: {
          ativo: boolean
          atualizado_em: string
          cidade: string | null
          cnpj: string | null
          condicoes_comerciais: string | null
          contato_nome: string | null
          criado_em: string
          criado_por: string | null
          email: string | null
          endereco: string | null
          id: string
          nome_fantasia: string | null
          prazo_pagamento_dias: number
          razao_social: string
          telefone: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          cidade?: string | null
          cnpj?: string | null
          condicoes_comerciais?: string | null
          contato_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          nome_fantasia?: string | null
          prazo_pagamento_dias?: number
          razao_social: string
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          cidade?: string | null
          cnpj?: string | null
          condicoes_comerciais?: string | null
          contato_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          nome_fantasia?: string | null
          prazo_pagamento_dias?: number
          razao_social?: string
          telefone?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      contas_pagar: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          atualizado_em: string
          atualizado_por: string | null
          comprovante_path: string | null
          criado_em: string
          criado_por: string | null
          data_prevista: string
          forma_pagamento: string | null
          id: string
          observacoes: string | null
          pagamento_registrado_por: string | null
          pago_em: string | null
          status: string
          transportador_id: string | null
          valor: number
          viagem_id: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          comprovante_path?: string | null
          criado_em?: string
          criado_por?: string | null
          data_prevista: string
          forma_pagamento?: string | null
          id?: string
          observacoes?: string | null
          pagamento_registrado_por?: string | null
          pago_em?: string | null
          status?: string
          transportador_id?: string | null
          valor: number
          viagem_id: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          comprovante_path?: string | null
          criado_em?: string
          criado_por?: string | null
          data_prevista?: string
          forma_pagamento?: string | null
          id?: string
          observacoes?: string | null
          pagamento_registrado_por?: string | null
          pago_em?: string | null
          status?: string
          transportador_id?: string | null
          valor?: number
          viagem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_pagar_transportador_id_fkey"
            columns: ["transportador_id"]
            isOneToOne: false
            referencedRelation: "transportadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          cliente_id: string | null
          criado_em: string
          criado_por: string | null
          faturado_em: string | null
          forma_recebimento: string | null
          id: string
          observacoes: string | null
          recebido_em: string | null
          status: string
          valor: number
          vencimento: string
          viagem_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_id?: string | null
          criado_em?: string
          criado_por?: string | null
          faturado_em?: string | null
          forma_recebimento?: string | null
          id?: string
          observacoes?: string | null
          recebido_em?: string | null
          status?: string
          valor: number
          vencimento: string
          viagem_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_id?: string | null
          criado_em?: string
          criado_por?: string | null
          faturado_em?: string | null
          forma_recebimento?: string | null
          id?: string
          observacoes?: string | null
          recebido_em?: string | null
          status?: string
          valor?: number
          vencimento?: string
          viagem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_receber_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      contatos: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          cidade_regiao: string | null
          criado_em: string
          criado_por: string | null
          empresa: string | null
          id: string
          modais: string[]
          nome: string
          observacao: string | null
          telefone: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          cidade_regiao?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa?: string | null
          id?: string
          modais?: string[]
          nome: string
          observacao?: string | null
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          cidade_regiao?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa?: string | null
          id?: string
          modais?: string[]
          nome?: string
          observacao?: string | null
          telefone?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      despesas_viagem: {
        Row: {
          categoria: string
          criado_em: string
          criado_por: string | null
          data: string
          descricao: string
          id: string
          valor: number
          viagem_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          criado_em?: string
          criado_por?: string | null
          data?: string
          descricao: string
          id?: string
          valor: number
          viagem_id: string
        }
        Update: {
          categoria?: string
          criado_em?: string
          criado_por?: string | null
          data?: string
          descricao?: string
          id?: string
          valor?: number
          viagem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "despesas_viagem_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_viagem_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_viagem_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos: {
        Row: {
          criado_em: string
          entidade_id: string
          entidade_tipo: string
          enviado_por: string | null
          id: string
          nome: string
          storage_path: string
          validade: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          entidade_id: string
          entidade_tipo: string
          enviado_por?: string | null
          id?: string
          nome: string
          storage_path: string
          validade?: string | null
        }
        Update: {
          criado_em?: string
          entidade_id?: string
          entidade_tipo?: string
          enviado_por?: string | null
          id?: string
          nome?: string
          storage_path?: string
          validade?: string | null
        }
        Relationships: []
      }
      fretes: {
        Row: {
          arquivado: boolean
          arquivado_em: string | null
          arquivado_por: string | null
          atualizado_em: string
          atualizado_por: string | null
          cliente_id: string | null
          codigo: string
          condicoes_carregamento: string | null
          condicoes_pagamento: string | null
          criado_em: string
          criado_por: string | null
          data_carregamento: string | null
          data_fim: string | null
          destino: string
          destino_uf: string | null
          dias_semana: number[]
          distancia_km: number | null
          endereco_carregamento: string | null
          endereco_entrega: string | null
          hora_carregamento: string | null
          id: string
          margem: number | null
          observacoes: string | null
          origem: string
          origem_uf: string | null
          qtd_veiculos: number
          responsavel_id: string | null
          status: string
          tipo_carga: string | null
          tipo_frete: string
          tipo_veiculo: string
          valor_cliente: number
          valor_transportador: number
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino: string
          destino_uf?: string | null
          dias_semana?: number[]
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string
          margem?: never
          observacoes?: string | null
          origem: string
          origem_uf?: string | null
          qtd_veiculos?: number
          responsavel_id?: string | null
          status?: string
          tipo_carga?: string | null
          tipo_frete?: string
          tipo_veiculo: string
          valor_cliente?: number
          valor_transportador?: number
        }
        Update: {
          arquivado?: boolean
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string
          destino_uf?: string | null
          dias_semana?: number[]
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string
          margem?: never
          observacoes?: string | null
          origem?: string
          origem_uf?: string | null
          qtd_veiculos?: number
          responsavel_id?: string | null
          status?: string
          tipo_carga?: string | null
          tipo_frete?: string
          tipo_veiculo?: string
          valor_cliente?: number
          valor_transportador?: number
        }
        Relationships: [
          {
            foreignKeyName: "fretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      fretes_fechamentos: {
        Row: {
          data: string
          fechado_em: string
          fechado_por: string | null
          fechado_por_nome: string | null
          frete_id: string
          id: string
          motorista: string
          observacao: string | null
          placa: string | null
          status: string
          telefone: string | null
          viagem_id: string | null
        }
        ComputedFields: never
        Insert: {
          data: string
          fechado_em?: string
          fechado_por?: string | null
          fechado_por_nome?: string | null
          frete_id: string
          id?: string
          motorista: string
          observacao?: string | null
          placa?: string | null
          status?: string
          telefone?: string | null
          viagem_id?: string | null
        }
        Update: {
          data?: string
          fechado_em?: string
          fechado_por?: string | null
          fechado_por_nome?: string | null
          frete_id?: string
          id?: string
          motorista?: string
          observacao?: string | null
          placa?: string | null
          status?: string
          telefone?: string | null
          viagem_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fretes_fechamentos_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_fechamentos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      fretes_mural: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          criado_por: string | null
          frete_id: string
          id: string
          logo_url: string | null
          publicado_em: string
          slug: string
          telefone_contato: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          frete_id: string
          id?: string
          logo_url?: string | null
          publicado_em?: string
          slug?: string
          telefone_contato?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          frete_id?: string
          id?: string
          logo_url?: string | null
          publicado_em?: string
          slug?: string
          telefone_contato?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fretes_mural_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: true
            referencedRelation: "fretes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_mural_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: true
            referencedRelation: "fretes_arquivados_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_mural_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: true
            referencedRelation: "fretes_arquivados_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_mural_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: true
            referencedRelation: "fretes_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fretes_mural_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: true
            referencedRelation: "fretes_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_alteracoes: {
        Row: {
          acao: string
          criado_em: string
          dados: Json | null
          id: number
          registro_id: string
          tabela: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          criado_em?: string
          dados?: Json | null
          id?: never
          registro_id: string
          tabela: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          criado_em?: string
          dados?: Json | null
          id?: never
          registro_id?: string
          tabela?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      mensagens_usuario: {
        Row: {
          atualizado_em: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          texto?: string
          user_id: string
        }
        Update: {
          atualizado_em?: string
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      modelos_mensagem: {
        Row: {
          criado_em: string
          id: string
          nome: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          nome: string
          texto: string
          user_id?: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      motoristas: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          categoria_cnh: string
          cnh: string
          cpf: string
          criado_em: string
          criado_por: string | null
          id: string
          nome: string
          operacoes_aptas: string[]
          status: string
          telefone: string | null
          transportador_id: string | null
          validade_cnh: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          categoria_cnh: string
          cnh: string
          cpf: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome: string
          operacoes_aptas?: string[]
          status?: string
          telefone?: string | null
          transportador_id?: string | null
          validade_cnh: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          categoria_cnh?: string
          cnh?: string
          cpf?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome?: string
          operacoes_aptas?: string[]
          status?: string
          telefone?: string | null
          transportador_id?: string | null
          validade_cnh?: string
        }
        Relationships: [
          {
            foreignKeyName: "motoristas_transportador_id_fkey"
            columns: ["transportador_id"]
            isOneToOne: false
            referencedRelation: "transportadores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          nome: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          nome?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome?: string | null
        }
        Relationships: []
      }
      transportadores: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          cidade: string | null
          contato_id: string | null
          criado_em: string
          criado_por: string | null
          documento: string
          email: string | null
          endereco: string | null
          id: string
          nome_fantasia: string | null
          razao_social: string
          telefone: string | null
          tipo_pessoa: string
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          cidade?: string | null
          contato_id?: string | null
          criado_em?: string
          criado_por?: string | null
          documento: string
          email?: string | null
          endereco?: string | null
          id?: string
          nome_fantasia?: string | null
          razao_social: string
          telefone?: string | null
          tipo_pessoa?: string
          uf?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          cidade?: string | null
          contato_id?: string | null
          criado_em?: string
          criado_por?: string | null
          documento?: string
          email?: string | null
          endereco?: string | null
          id?: string
          nome_fantasia?: string | null
          razao_social?: string
          telefone?: string | null
          tipo_pessoa?: string
          uf?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transportadores_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      veiculos: {
        Row: {
          ano: number | null
          atualizado_em: string
          atualizado_por: string | null
          capacidade_kg: number | null
          criado_em: string
          criado_por: string | null
          id: string
          modelo: string
          operacoes_aptas: string[]
          placa: string
          renavam: string | null
          status: string
          tipo_veiculo: string
          transportador_id: string | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          atualizado_em?: string
          atualizado_por?: string | null
          capacidade_kg?: number | null
          criado_em?: string
          criado_por?: string | null
          id?: string
          modelo: string
          operacoes_aptas?: string[]
          placa: string
          renavam?: string | null
          status?: string
          tipo_veiculo: string
          transportador_id?: string | null
        }
        Update: {
          ano?: number | null
          atualizado_em?: string
          atualizado_por?: string | null
          capacidade_kg?: number | null
          criado_em?: string
          criado_por?: string | null
          id?: string
          modelo?: string
          operacoes_aptas?: string[]
          placa?: string
          renavam?: string | null
          status?: string
          tipo_veiculo?: string
          transportador_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_transportador_id_fkey"
            columns: ["transportador_id"]
            isOneToOne: false
            referencedRelation: "transportadores"
            referencedColumns: ["id"]
          },
        ]
      }
      viagem_eventos: {
        Row: {
          criado_em: string
          criado_por: string | null
          descricao: string | null
          gravidade: string | null
          id: string
          ocorrido_em: string
          resolvida: boolean
          status: string | null
          tipo: string
          titulo: string
          viagem_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          gravidade?: string | null
          id?: string
          ocorrido_em?: string
          resolvida?: boolean
          status?: string | null
          tipo: string
          titulo: string
          viagem_id: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          gravidade?: string | null
          id?: string
          ocorrido_em?: string
          resolvida?: boolean
          status?: string | null
          tipo?: string
          titulo?: string
          viagem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "viagem_eventos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagem_eventos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagem_eventos_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens_operacional"
            referencedColumns: ["id"]
          },
        ]
      }
      viagens: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          carregamento_em: string | null
          cliente_id: string | null
          criado_em: string
          criado_por: string | null
          destino: string
          destino_uf: string | null
          entrega_em: string | null
          frete_id: string
          id: string
          motorista_id: string | null
          numero: string
          observacoes: string | null
          origem: string
          origem_uf: string | null
          previsao_chegada: string | null
          programado_para: string | null
          saida_em: string | null
          status: string
          transportador_id: string | null
          valor_cliente: number
          valor_transportador: number
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          carregamento_em?: string | null
          cliente_id?: string | null
          criado_em?: string
          criado_por?: string | null
          destino: string
          destino_uf?: string | null
          entrega_em?: string | null
          frete_id: string
          id?: string
          motorista_id?: string | null
          numero?: string
          observacoes?: string | null
          origem: string
          origem_uf?: string | null
          previsao_chegada?: string | null
          programado_para?: string | null
          saida_em?: string | null
          status?: string
          transportador_id?: string | null
          valor_cliente?: number
          valor_transportador?: number
          veiculo_id?: string | null
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          carregamento_em?: string | null
          cliente_id?: string | null
          criado_em?: string
          criado_por?: string | null
          destino?: string
          destino_uf?: string | null
          entrega_em?: string | null
          frete_id?: string
          id?: string
          motorista_id?: string | null
          numero?: string
          observacoes?: string | null
          origem?: string
          origem_uf?: string | null
          previsao_chegada?: string | null
          programado_para?: string | null
          saida_em?: string | null
          status?: string
          transportador_id?: string | null
          valor_cliente?: number
          valor_transportador?: number
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viagens_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "motoristas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_transportador_id_fkey"
            columns: ["transportador_id"]
            isOneToOne: false
            referencedRelation: "transportadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      fretes_arquivados_financeiro: {
        Row: {
          arquivado: boolean | null
          arquivado_em: string | null
          arquivado_por: string | null
          atualizado_em: string | null
          atualizado_por: string | null
          cliente_id: string | null
          codigo: string | null
          condicoes_carregamento: string | null
          condicoes_pagamento: string | null
          criado_em: string | null
          criado_por: string | null
          data_carregamento: string | null
          data_fim: string | null
          destino: string | null
          destino_uf: string | null
          dias_semana: number[] | null
          distancia_km: number | null
          endereco_carregamento: string | null
          endereco_entrega: string | null
          hora_carregamento: string | null
          id: string | null
          margem: number | null
          observacoes: string | null
          origem: string | null
          origem_uf: string | null
          qtd_veiculos: number | null
          responsavel_id: string | null
          status: string | null
          tem_viagem: boolean | null
          tipo_carga: string | null
          tipo_frete: string | null
          tipo_veiculo: string | null
          valor_cliente: number | null
          valor_transportador: number | null
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          margem?: number | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_cliente?: number | null
          valor_transportador?: number | null
        }
        Update: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          margem?: number | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_cliente?: number | null
          valor_transportador?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      fretes_arquivados_operacional: {
        Row: {
          arquivado: boolean | null
          arquivado_em: string | null
          arquivado_por: string | null
          atualizado_em: string | null
          atualizado_por: string | null
          cliente_id: string | null
          codigo: string | null
          condicoes_carregamento: string | null
          condicoes_pagamento: string | null
          criado_em: string | null
          criado_por: string | null
          data_carregamento: string | null
          data_fim: string | null
          destino: string | null
          destino_uf: string | null
          dias_semana: number[] | null
          distancia_km: number | null
          endereco_carregamento: string | null
          endereco_entrega: string | null
          hora_carregamento: string | null
          id: string | null
          observacoes: string | null
          origem: string | null
          origem_uf: string | null
          qtd_veiculos: number | null
          responsavel_id: string | null
          status: string | null
          tem_viagem: boolean | null
          tipo_carga: string | null
          tipo_frete: string | null
          tipo_veiculo: string | null
          valor_transportador: number | null
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_transportador?: number | null
        }
        Update: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_transportador?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      fretes_financeiro: {
        Row: {
          arquivado: boolean | null
          arquivado_em: string | null
          arquivado_por: string | null
          atualizado_em: string | null
          atualizado_por: string | null
          cliente_id: string | null
          codigo: string | null
          condicoes_carregamento: string | null
          condicoes_pagamento: string | null
          criado_em: string | null
          criado_por: string | null
          data_carregamento: string | null
          data_fim: string | null
          destino: string | null
          destino_uf: string | null
          dias_semana: number[] | null
          distancia_km: number | null
          endereco_carregamento: string | null
          endereco_entrega: string | null
          hora_carregamento: string | null
          id: string | null
          margem: number | null
          observacoes: string | null
          origem: string | null
          origem_uf: string | null
          qtd_veiculos: number | null
          responsavel_id: string | null
          status: string | null
          tem_viagem: boolean | null
          tipo_carga: string | null
          tipo_frete: string | null
          tipo_veiculo: string | null
          valor_cliente: number | null
          valor_transportador: number | null
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          margem?: number | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_cliente?: number | null
          valor_transportador?: number | null
        }
        Update: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          margem?: number | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_cliente?: number | null
          valor_transportador?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      fretes_operacional: {
        Row: {
          arquivado: boolean | null
          arquivado_em: string | null
          arquivado_por: string | null
          atualizado_em: string | null
          atualizado_por: string | null
          cliente_id: string | null
          codigo: string | null
          condicoes_carregamento: string | null
          condicoes_pagamento: string | null
          criado_em: string | null
          criado_por: string | null
          data_carregamento: string | null
          data_fim: string | null
          destino: string | null
          destino_uf: string | null
          dias_semana: number[] | null
          distancia_km: number | null
          endereco_carregamento: string | null
          endereco_entrega: string | null
          hora_carregamento: string | null
          id: string | null
          observacoes: string | null
          origem: string | null
          origem_uf: string | null
          qtd_veiculos: number | null
          responsavel_id: string | null
          status: string | null
          tem_viagem: boolean | null
          tipo_carga: string | null
          tipo_frete: string | null
          tipo_veiculo: string | null
          valor_transportador: number | null
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_transportador?: number | null
        }
        Update: {
          arquivado?: boolean | null
          arquivado_em?: string | null
          arquivado_por?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string | null
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string | null
          criado_por?: string | null
          data_carregamento?: string | null
          data_fim?: string | null
          destino?: string | null
          destino_uf?: string | null
          dias_semana?: number[] | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          qtd_veiculos?: number | null
          responsavel_id?: string | null
          status?: string | null
          tem_viagem?: never
          tipo_carga?: string | null
          tipo_frete?: string | null
          tipo_veiculo?: string | null
          valor_transportador?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      viagens_financeiro: {
        Row: {
          atualizado_em: string | null
          atualizado_por: string | null
          carregamento_em: string | null
          cliente_id: string | null
          criado_em: string | null
          criado_por: string | null
          destino: string | null
          destino_uf: string | null
          entrega_em: string | null
          frete_id: string | null
          id: string | null
          motorista_id: string | null
          numero: string | null
          observacoes: string | null
          origem: string | null
          origem_uf: string | null
          previsao_chegada: string | null
          programado_para: string | null
          saida_em: string | null
          status: string | null
          transportador_id: string | null
          valor_cliente: number | null
          valor_transportador: number | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          carregamento_em?: string | null
          cliente_id?: string | null
          criado_em?: string | null
          criado_por?: string | null
          destino?: string | null
          destino_uf?: string | null
          entrega_em?: string | null
          frete_id?: string | null
          id?: string | null
          motorista_id?: string | null
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          previsao_chegada?: string | null
          programado_para?: string | null
          saida_em?: string | null
          status?: string | null
          transportador_id?: string | null
          valor_cliente?: number | null
          valor_transportador?: number | null
          veiculo_id?: string | null
        }
        Update: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          carregamento_em?: string | null
          cliente_id?: string | null
          criado_em?: string | null
          criado_por?: string | null
          destino?: string | null
          destino_uf?: string | null
          entrega_em?: string | null
          frete_id?: string | null
          id?: string | null
          motorista_id?: string | null
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          previsao_chegada?: string | null
          programado_para?: string | null
          saida_em?: string | null
          status?: string | null
          transportador_id?: string | null
          valor_cliente?: number | null
          valor_transportador?: number | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viagens_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "motoristas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_transportador_id_fkey"
            columns: ["transportador_id"]
            isOneToOne: false
            referencedRelation: "transportadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      viagens_operacional: {
        Row: {
          atualizado_em: string | null
          atualizado_por: string | null
          carregamento_em: string | null
          cliente_id: string | null
          criado_em: string | null
          criado_por: string | null
          destino: string | null
          destino_uf: string | null
          entrega_em: string | null
          frete_id: string | null
          id: string | null
          motorista_id: string | null
          numero: string | null
          observacoes: string | null
          origem: string | null
          origem_uf: string | null
          previsao_chegada: string | null
          programado_para: string | null
          saida_em: string | null
          status: string | null
          transportador_id: string | null
          valor_transportador: number | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          carregamento_em?: string | null
          cliente_id?: string | null
          criado_em?: string | null
          criado_por?: string | null
          destino?: string | null
          destino_uf?: string | null
          entrega_em?: string | null
          frete_id?: string | null
          id?: string | null
          motorista_id?: string | null
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          previsao_chegada?: string | null
          programado_para?: string | null
          saida_em?: string | null
          status?: string | null
          transportador_id?: string | null
          valor_transportador?: number | null
          veiculo_id?: string | null
        }
        Update: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          carregamento_em?: string | null
          cliente_id?: string | null
          criado_em?: string | null
          criado_por?: string | null
          destino?: string | null
          destino_uf?: string | null
          entrega_em?: string | null
          frete_id?: string | null
          id?: string | null
          motorista_id?: string | null
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          origem_uf?: string | null
          previsao_chegada?: string | null
          programado_para?: string | null
          saida_em?: string | null
          status?: string | null
          transportador_id?: string | null
          valor_transportador?: number | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viagens_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_arquivados_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_financeiro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_frete_id_fkey"
            columns: ["frete_id"]
            isOneToOne: false
            referencedRelation: "fretes_operacional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "motoristas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_transportador_id_fkey"
            columns: ["transportador_id"]
            isOneToOne: false
            referencedRelation: "transportadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      arquivar_fretes_vencidos: { Args: { _ids: string[] }; Returns: number }
      can_manage_user_module: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      frete_mural_publico: {
        Args: { _slug: string }
        Returns: {
          codigo: string
          condicoes_carregamento: string
          condicoes_pagamento: string
          data_carregamento: string
          destino: string
          destino_uf: string
          hora_carregamento: string
          logo_url: string
          origem: string
          origem_uf: string
          qtd_veiculos: number
          telefone_contato: string
          tipo_carga: string
          tipo_veiculo: string
          valor_transportador: number
        }[]
      }
      frete_publico: {
        Args: { _id: string }
        Returns: {
          codigo: string
          condicoes_carregamento: string
          condicoes_pagamento: string
          data_carregamento: string
          destino: string
          destino_uf: string
          hora_carregamento: string
          origem: string
          origem_uf: string
          qtd_veiculos: number
          status: string
          tipo_carga: string
          tipo_veiculo: string
          valor_transportador: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_operacional_only: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      pode_gerenciar_arquivo_frete: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tem_papel: { Args: { _papeis: string[] }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "operador"
        | "diretoria"
        | "comercial"
        | "operacional"
        | "financeiro"
        | "master"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "operador",
        "diretoria",
        "comercial",
        "operacional",
        "financeiro",
        "master",
      ],
    },
  },
} as const
