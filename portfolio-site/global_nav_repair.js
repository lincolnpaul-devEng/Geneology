const fs = require('fs');
const path = require('path');

const sourceFile = 'about.html';
const targetFiles = ['index.html', 'work.html', 'insights.html'];

function repairFile(targetFile) {
    console.log(`Repairing ${targetFile}...`);
    let sourceContent = fs.readFileSync(sourceFile, 'utf8');
    let targetContent = fs.readFileSync(targetFile, 'utf8');

    // 1. Extract the clean nav from about.html
    const navRegex = /<div class 
    const sourceMatch = sourceContent.match(navRegex);
    
    if (!sourceMatch) {
        console.error(`Could not find navbar in ${sourceFile}`);
        return;
    }
    const cleanNav = sourceMatch[0];

    // 2. Replace the navbar in target
    let updatedContent = targetContent.replace(navRegex, cleanNav);

    // 3. Clean up the specific corruption (stray navbar-btn__inner)
    // This removes the corrupted block that was causing page height issues
    const corruptionRegex = /<span class="navbar-btn__inner" data-btn-inner="">[\s\S]*?<\/a>/g;
    updatedContent = updatedContent.replace(corruptionRegex, '');

    // 4. Ensure data-dock-ready is handled (if present in html tag)
    // Just in case it was stuck on false
    updatedContent = updatedContent.replace(/html data-dock-ready="false"/, 'html');

    if (targetContent !== updatedContent) {
        fs.writeFileSync(targetFile, updatedContent);
        console.log(`Successfully repaired ${targetFile}`);
    } else {
        console.log(`No changes needed for ${targetFile}`);
    }
}

targetFiles.forEach(repairFile);
console.log('Global Navigation Repair Complete.');
