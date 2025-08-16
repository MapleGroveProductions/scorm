import * as fs from 'fs';
import * as path from 'path';
import * as JSZip from 'jszip';

export class ZipPackager {
  async createZip(sourceDir: string, outputPath: string): Promise<string> {
    const zip = new JSZip.default();
    
    // Add all files from source directory to zip
    await this.addDirectoryToZip(zip, sourceDir, '');
    
    // Generate zip file
    const zipBuffer = await zip.generateAsync({ 
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });
    
    // Write zip file
    fs.writeFileSync(outputPath, zipBuffer);
    
    return outputPath;
  }
  
  private async addDirectoryToZip(zip: JSZip.default, dirPath: string, relativePath: string): Promise<void> {
    const items = fs.readdirSync(dirPath);
    
    for (const item of items) {
      const itemPath = path.join(dirPath, item);
      const itemRelativePath = relativePath ? `${relativePath}/${item}` : item;
      
      const stat = fs.statSync(itemPath);
      
      if (stat.isDirectory()) {
        // Recursively add subdirectory
        await this.addDirectoryToZip(zip, itemPath, itemRelativePath);
      } else if (stat.isFile()) {
        // Add file to zip
        const fileContent = fs.readFileSync(itemPath);
        zip.file(itemRelativePath, fileContent);
      }
    }
  }
}
