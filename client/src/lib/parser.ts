import { Activity, CategoryGroup } from "../types";

export const parseActivities = (text: string): CategoryGroup[] => {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  
  // Define the 15 known categories and their start patterns
  const categoryPatterns = [
    { name: "1. Obras previas / Terreno", pattern: /^1\.\s*Obras/ },
    { name: "2. Cimentaciones y zapatas", pattern: /^2️⃣\s*Cimentaciones/ },
    { name: "3. Columnas y muros (Primer nivel)", pattern: /^3️⃣\s*Columnas/ },
    { name: "4. Muros de bloque", pattern: /^4️⃣\s*Muros/ },
    { name: "5. Losas y entrepisos", pattern: /^5️⃣\s*Losas/ },
    { name: "6. Cubierta / Techo", pattern: /^6️⃣\s*Cubierta/ },
    { name: "7. Instalaciones hidrosanitarias", pattern: /^7️⃣\s*Instalaciones/ },
    { name: "8. Acabado de muros y cajillos", pattern: /^8️⃣\s*Acabado/ },
    { name: "9. Paredes de tablayeso", pattern: /^9️⃣\s*Paredes/ },
    { name: "10. Instalaciones eléctricas", pattern: /^🔟\s*Instalaciones/ },
    { name: "11. Carpintería y marcos", pattern: /^1️⃣1️⃣\s*Carpintería/ },
    { name: "12. Aparatos sanitarios y equipos", pattern: /^1️⃣2️⃣\s*Aparatos/ },
    { name: "13. Obras exteriores y paisajismo", pattern: /^1️⃣3️⃣\s*Obras/ },
    { name: "14. Construcción de cisterna", pattern: /^14️⃣\s*Construcción/ },
    { name: "15. Limpieza final y entrega", pattern: /^1️⃣\s*5️⃣\s*Limpieza/ },
  ];

  const groups: CategoryGroup[] = categoryPatterns.map(c => ({
    name: c.name,
    activities: [],
    totalProgress: 0
  }));

  let currentCategoryIndex = -1;
  
  // Temporary storage for building an activity
  let currentBlock: { id?: number, lines: string[] } | null = null;

  const flushBlock = () => {
    if (!currentBlock || !currentBlock.id || currentCategoryIndex === -1) return;
    
    // Process the block to find the activity name
    // The block contains lines like:
    // Category Name (spread over lines)
    // Activity Name (spread over lines)
    // 10% (Progress)
    // FALSO (Status)
    // Notes
    
    // Heuristic:
    // 1. Skip lines that match the current category name (approximately)
    // 2. The activity name is likely the text before "10%" or "FALSO"
    
    const contentLines = currentBlock.lines;
    const nameParts: string[] = [];
    
    let foundEnd = false;
    
    for (const line of contentLines) {
      if (line.includes('%') || line === 'FALSO' || line === 'VERDADERO' || line.includes("00:00")) {
        foundEnd = true;
        continue;
      }
      
      if (foundEnd) continue; // Ignore parsing after we hit metadata
      
      // Filter out category name artifacts if they appear in the activity block
      // e.g. "Obras", "previas" might appear
      const isCategoryArtifact = ["Obras", "previas", "Cimentaciones", "Columnas", "Muros", "Losas", "Cubierta", "Instalaciones", "Acabado", "Paredes", "Carpintería", "Aparatos", "Construcción", "Limpieza", "Cisternas"].includes(line);
      
      if (!isCategoryArtifact && line.length > 2) { // Ignore short garbage
         nameParts.push(line);
      }
    }
    
    let activityName = nameParts.join(' ');
    
    // Cleanup common prefixes/suffixes
    activityName = activityName.replace(/^y\s+/, ''); // "y nivelación" -> "nivelación"
    activityName = activityName.replace(/^\W+/, '');
    
    if (!activityName) activityName = "Actividad " + currentBlock.id;
    
    // Capitalize
    activityName = activityName.charAt(0).toUpperCase() + activityName.slice(1);

    groups[currentCategoryIndex].activities.push({
      id: currentBlock.id,
      category: groups[currentCategoryIndex].name,
      name: activityName,
      notes: '',
      status: 'pending',
      progress: 0
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Check if this line is a category header
    const categoryMatchIndex = categoryPatterns.findIndex(p => p.pattern.test(line));
    if (categoryMatchIndex !== -1) {
      // Flush previous activity if exists
      if (currentBlock) flushBlock();
      currentBlock = null;
      
      currentCategoryIndex = categoryMatchIndex;
      continue;
    }

    // Check if this is a new activity ID
    // IDs are numbers on their own line, usually sequential
    if (/^\d+$/.test(line)) {
      if (currentBlock) flushBlock();
      
      currentBlock = {
        id: parseInt(line),
        lines: []
      };
      continue;
    }

    // Accumulate lines for current activity
    if (currentBlock) {
      currentBlock.lines.push(line);
    }
  }
  
  // Flush last block
  if (currentBlock) flushBlock();

  // Remove empty categories if any
  return groups.filter(g => g.activities.length > 0 || true); // Keep all 15 even if empty for structure
};
