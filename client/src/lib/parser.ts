import { Activity, CategoryGroup } from "../types";

export const parseActivities = (text: string): CategoryGroup[] => {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const categories: CategoryGroup[] = [];
  let currentCategory: CategoryGroup | null = null;
  
  // Helper to find if a line is a category header (e.g., "1. Obras previas...")
  const isCategoryHeader = (line: string) => {
    return /^\d+[.|️⃣].+/.test(line) && (line.includes("(") || line.includes("sub-actividad"));
  };

  // We'll extract items by looking for the pattern of Number -> Category Name -> Activity Name
  // The file format is very irregular, so we'll use a state machine approach.
  
  let buffer: string[] = [];
  let currentActivity: Partial<Activity> = {};
  
  // Regex to identify the start of a data block (the index number)
  // It seems to be a number on its own line
  const isIndex = (line: string) => /^\d+$/.test(line);
  
  // First pass: Identify explicit category headers
  // Actually, since the file is so messy, let's try to just find the blocks.
  
  /*
   Structure often looks like:
   85: 1
   91: Obras
   93: previas
   99: Limpieza
   101: general del terreno
   ...
  */

  let tempActivities: any[] = [];
  let captureMode = 'idle'; // idle, index, category, activity
  let currentBlock: { id?: number, categoryLines: string[], activityLines: string[], notesLines: string[] } = { categoryLines: [], activityLines: [], notesLines: [] };
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Heuristic: Lines starting with "1.", "2.", "1️⃣" are usually section headers
    if (isCategoryHeader(line)) {
      // This helps us map the category name correctly later if needed, 
      // but the table data itself contains category names.
      continue;
    }
    
    if (isIndex(line)) {
      // Save previous block if exists
      if (currentBlock.id) {
        tempActivities.push(currentBlock);
      }
      
      // Start new block
      currentBlock = {
        id: parseInt(line),
        categoryLines: [],
        activityLines: [],
        notesLines: []
      };
      captureMode = 'category';
      continue;
    }
    
    if (captureMode === 'category') {
      // Heuristic: Category usually 1-3 lines, then Activity starts.
      // How to distinguish? Activity usually starts after we see a category-like word.
      // Let's look at the known categories: "Obras previas", "Cimentaciones", "Cisternas".
      
      // If line is a known keyword or we decide to switch
      // Actually, looking at the file:
      // 1
      // Obras
      // previas
      // Limpieza
      // general del terreno
      // 10%
      
      // The "10%" or similar percentage seems to be the delimiter for the activity name end.
      if (line.includes('%')) {
        captureMode = 'notes'; // Skip to notes/end
        continue;
      }
      
      if (line === 'FALSO' || line === 'VERDADERO') {
         captureMode = 'notes'; 
         continue;
      }

      // This is the tricky part: distinguishing Category from Activity.
      // We'll assume the first 1-2 lines are category if they match known categories, rest is activity.
      // Or we can try to collect everything and split later.
      
      // Let's collect into a generic buffer and assume the category is repeated.
      // In the file: "Obras" (line 91), "previas" (line 93). "Limpieza" (line 99).
      
      // Let's use the "Category" column concept.
      // We know the categories are: 
      // Obras previas
      // Cimentaciones
      // Estructura (probably)
      // Albañilería
      // Instalaciones...
      
      // Simplified approach: 
      // The first few words are category.
      // Let's append to a combined string and rely on user to fix or us to clean up.
      currentBlock.activityLines.push(line);
    }
  }
  // Push last
  if (currentBlock.id) {
    tempActivities.push(currentBlock);
  }

  // Post-process blocks into Activities
  const processedActivities: Activity[] = tempActivities.map(block => {
    const fullText = block.activityLines.join(' ');
    
    // We need to separate Category from Activity Name.
    // Known categories mapping based on text analysis
    let category = "General";
    let name = fullText;

    const categories = [
      "Obras previas",
      "Cimentaciones",
      "Cisternas",
      "Limpieza final y entrega",
      "Estructura",
      "Albañilería",
      "Instalaciones"
    ];

    for (const cat of categories) {
      // normalize
      const normText = fullText.toLowerCase();
      const normCat = cat.toLowerCase();
      
      if (normText.startsWith(normCat)) {
        category = cat;
        name = fullText.substring(cat.length).trim();
        // Remove leading "/" or "-" if present
        name = name.replace(/^[\/\-]\s*/, '');
        break;
      }
    }
    
    // Fallback for split words like "Obras previas" appearing as "Obras previas"
    if (category === "General") {
        if (fullText.startsWith("Obras previas")) { category = "Obras previas"; name = fullText.replace("Obras previas", ""); }
        else if (fullText.startsWith("Cimentaciones")) { category = "Cimentaciones"; name = fullText.replace("Cimentaciones", ""); }
        else if (fullText.startsWith("Cisternas")) { category = "Cisternas"; name = fullText.replace("Cisternas", ""); }
    }

    // Clean up name
    name = name.trim();
    // Remove common artifacts
    name = name.replace(/^y\s+/, ''); // "y nivelación" -> "nivelación" if split badly
    name = name.charAt(0).toUpperCase() + name.slice(1);

    return {
      id: block.id,
      category,
      name,
      notes: '',
      status: 'pending',
      progress: 0,
      history: []
    };
  });

  // Group by category
  const groups: Record<string, Activity[]> = {};
  processedActivities.forEach(act => {
    if (!groups[act.category]) groups[act.category] = [];
    groups[act.category].push(act);
  });

  return Object.entries(groups).map(([name, activities]) => ({
    name,
    activities,
    totalProgress: 0
  }));
};
