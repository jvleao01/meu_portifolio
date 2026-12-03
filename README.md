# Portfólio — João Victor

Portfólio pessoal de estudante de Ciência da Computação, feito para apresentar meus conhecimentos e projetos em candidaturas a estágio na área de TI.

🔗 **Demonstração:** https://meuportifolio-green-chi.vercel.app/
---

## Sobre o projeto

Site de página única, responsivo e em português, com as seções **Início, Sobre, Conhecimentos, Projetos, Formação e Contato**. Foi construído só com HTML, CSS e JavaScript puro: não usa framework, biblioteca nem etapa de build. Basta abrir o `index.html` no navegador.

### Destaques

- **Chuva de caracteres** no fundo da página inteira, desenhada em `<canvas>`.
- **Menu com efeito gooey (gotas):** a marcação acompanha a seção visível. No celular vira uma barra de ícones fixa na parte de baixo da tela.
- **Cartões de projetos empilhados e animados.** Dá para arrastar o da frente, usar as setas ou clicar num cartão ao fundo.
- **Ícones de contato com efeito de vidro** para GitHub, LinkedIn, Instagram e WhatsApp.
- **Carrossel deslizante** dos conhecimentos no celular.
- **Acessibilidade:**
  - link para pular ao conteúdo e navegação por teclado;
  - textos alternativos nas imagens;
  - respeito à preferência do sistema por menos movimento (`prefers-reduced-motion`).

## Tecnologias utilizadas

### Linguagens

| Tecnologia | Uso no projeto |
|---|---|
| **HTML5** | Estrutura semântica (`header`, `nav`, `main`, `section`, `article`, `footer`) e atributos ARIA |
| **CSS3** | Layout com Grid e Flexbox, variáveis CSS, media queries, `scroll-snap`, `clip-path`, `backdrop-filter`, animações e transições |
| **JavaScript (ES6+)** | Todas as interações, sem bibliotecas |

### APIs do navegador

| API | Uso no projeto |
|---|---|
| **Canvas 2D** | Efeito de chuva de caracteres no fundo |
| **WebGL2 / GLSL** | Shaders do efeito gooey do menu e do vidro dos ícones de contato; o site tem alternativa em CSS quando o WebGL não está disponível |
| **IntersectionObserver** | Destaque da seção atual no menu, animação de entrada dos blocos e pausa da chuva quando ela não está visível |
| **ResizeObserver** | Ajuste dos efeitos quando o tamanho da tela muda |
| **requestAnimationFrame** | Animações suaves dos efeitos |
| **Pointer Events** | Arrastar os cartões de projetos com mouse ou toque |
| **matchMedia** | Detecção de `prefers-reduced-motion` e do tamanho da tela |
| **CustomEvent** | Comunicação entre os scripts (troca de seção → menu) |

### Recursos externos e créditos

- **[Google Fonts](https://fonts.google.com/):** fontes Barlow Condensed, Inter e JetBrains Mono.
- **[Devicon](https://devicon.dev/):** ícones de HTML5, CSS3, JavaScript, Python e Git (licença MIT).
- **[React Bits](https://reactbits.dev/):** os componentes CardSwap, GlassIcons e GooeyNav serviram de base e foram reescritos em JavaScript puro, sem React.

### Ferramentas

- **Git** e **GitHub** para versionamento.
- **Visual Studio Code** como editor.

## Estrutura de pastas

```
meu_portifolio/
├── index.html              # página única
├── README.md
└── assets/
    ├── css/
    │   ├── style.css       # estilos gerais e responsividade
    │   ├── card-swap.css   # cartões de projetos
    │   ├── glass-icons.css # ícones de contato
    │   └── gooey-nav.css   # menu
    ├── js/
    │   ├── main.js         # menu ativo, animações de entrada, carrossel
    │   ├── terminal-rain.js# chuva de caracteres
    │   ├── card-swap.js    # cartões de projetos
    │   ├── glass-icons.js  # ícones de contato
    │   └── gooey-nav.js    # menu com efeito gooey
    └── img/                # foto, prints dos projetos, ícones e favicons
```

## Como executar

1. Clone o repositório:

   ```bash
   git clone https://github.com/jvleao01/meu_portifolio.git
   ```

2. Abra o arquivo `index.html` no navegador.

Também dá para usar a extensão **Live Server** do VS Code para recarregar a página automaticamente durante as alterações.

## Contato

- **GitHub:** [github.com/jvleao01](https://github.com/jvleao01)
- **LinkedIn:** [João Victor Cezário Leão](https://www.linkedin.com/in/jo%C3%A3o-victor-cezario-le%C3%A3o-10279824a/)
