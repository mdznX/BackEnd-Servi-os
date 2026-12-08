"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export const SERVICOS_ATUALIZADOS = "proptech:servicos-atualizados";

type Consulta<T> =
  | { estado: "carregando" }
  | { estado: "pronto"; dados: T }
  | { estado: "erro"; mensagem: string };

export function useConsultaServicos<T>(consultar: () => Promise<T>) {
  const pathname = usePathname();
  const [resultado, setResultado] = useState<Consulta<T>>({ estado: "carregando" });
  const [revisao, setRevisao] = useState(0);
  const recarregar = useCallback(() => setRevisao((n) => n + 1), []);

  useEffect(() => {
    window.addEventListener(SERVICOS_ATUALIZADOS, recarregar);
    return () => window.removeEventListener(SERVICOS_ATUALIZADOS, recarregar);
  }, [recarregar]);

  useEffect(() => {
    let ativo = true;
    setResultado({ estado: "carregando" });
    consultar().then(
      (dados) => { if (ativo) setResultado({ estado: "pronto", dados }); },
      (e: unknown) => { if (ativo) setResultado({ estado: "erro", mensagem: e instanceof Error ? e.message : String(e) }); },
    );
    return () => { ativo = false; };
  }, [consultar, pathname, revisao]);

  return { resultado, recarregar };
}
