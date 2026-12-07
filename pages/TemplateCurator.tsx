import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardFooter, Button, Dialog, DialogContent } from '../components/ui';
import { LayoutTemplate, Check, Eye } from 'lucide-react';
import { TEMPLATE_STYLES, TemplateStyle } from '../services/templateService';
import { useNavigate } from 'react-router-dom';
import { StudioWorkspace } from '../components/doc-studio/StudioWorkspace';

const TemplateCurator: React.FC = () => {
    const navigate = useNavigate();
    const [previewTemplate, setPreviewTemplate] = useState<TemplateStyle | null>(null);

    const handleUseTemplate = (styleId: string) => {
        navigate(`/create?style=${styleId}`);
    };

    const galleryContent = (
        <div className="p-4 sm:p-8 h-full overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-10">
                {TEMPLATE_STYLES.map((tpl) => (
                    <Card key={tpl.id} className="flex flex-col overflow-hidden transition-colors border-border hover:border-primary/40">
                        <div className="h-40 bg-muted/30 relative group overflow-hidden">
                            {tpl.image ? (
                                <img src={tpl.image} alt={tpl.nameEl} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-muted/20 text-muted-foreground/40">
                                    <LayoutTemplate className="w-4 h-4" aria-hidden="true" />
                                </div>
                            )}
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="h-8"
                                    onClick={() => setPreviewTemplate(tpl)}
                                >
                                    <Eye className="w-4 h-4 mr-1.5" aria-hidden="true" /> Προεπισκόπηση
                                </Button>
                            </div>
                        </div>
                        <CardHeader className="p-4 pb-2">
                            <div className="flex justify-between items-start gap-2">
                                <CardTitle className="text-base font-medium leading-tight">{tpl.nameEl}</CardTitle>
                                {tpl.previewColor && (
                                    <div
                                        className="w-3 h-3 rounded-full shrink-0 ring-1 ring-border"
                                        style={{ backgroundColor: tpl.previewColor }}
                                        title="Χρώμα έμφασης"
                                    />
                                )}
                            </div>
                            <CardDescription className="text-xs line-clamp-2 mt-1">{tpl.descriptionEl ?? tpl.description}</CardDescription>
                        </CardHeader>
                        <div className="px-4 pb-2 flex-1">
                            <div className="flex flex-wrap gap-1.5">
                                {tpl.tags?.slice(0, 3).map(tag => (
                                    <span key={tag} className="px-2 py-0.5 bg-secondary text-xs rounded-md text-secondary-foreground font-medium">{tag}</span>
                                ))}
                                {(tpl.tags?.length || 0) > 3 && (
                                    <span className="px-2 py-0.5 bg-muted text-xs rounded-md text-muted-foreground">+{(tpl.tags?.length || 0) - 3}</span>
                                )}
                            </div>
                        </div>
                        <CardFooter className="p-4 pt-2 mt-auto border-t bg-card">
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="w-full text-xs hover:bg-primary/10 hover:text-primary h-8"
                                onClick={() => handleUseTemplate(tpl.id)}
                            >
                                <Check className="w-4 h-4 mr-1.5" aria-hidden="true" /> Χρήση προτύπου
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>

            <Dialog open={!!previewTemplate} onOpenChange={(open) => !open && setPreviewTemplate(null)}>
                <DialogContent className="max-w-5xl h-[85vh] flex flex-col p-0 overflow-hidden bg-background">
                    {previewTemplate && (
                        <>
                            <div className="p-4 bg-card border-b border-border flex justify-between items-center gap-4 shrink-0">
                                <h3 className="font-medium truncate">{previewTemplate.nameEl}</h3>
                                <Button type="button" size="sm" onClick={() => handleUseTemplate(previewTemplate.id)}>
                                    Χρήση προτύπου
                                </Button>
                            </div>
                            <div className="flex-1 overflow-auto p-6 flex justify-center bg-muted/30">
                                {previewTemplate.image ? (
                                    <img src={previewTemplate.image} alt={previewTemplate.nameEl} className="rounded-sm max-w-full border border-border object-contain" />
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                                        <LayoutTemplate className="w-14 h-14 mb-4 opacity-25" aria-hidden="true" />
                                        <p className="text-sm">{previewTemplate.descriptionEl ?? previewTemplate.description}</p>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );

    return (
        <StudioWorkspace
            title="Συλλογή Προτύπων"
            icon={LayoutTemplate}
            iconColor="text-sky-500"
            iconBgColor="bg-sky-500/10"
            previewPanel={galleryContent}
        />
    );
};

export default TemplateCurator;
